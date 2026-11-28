"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useMeta } from "@/features/auth/api";
import { useSavePlan } from "@/features/catalog/api";
import type { Plan } from "@/lib/api/types";
import { humanize } from "@/lib/format";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  is_active: z.boolean(),
  rank: z.coerce.number<number>().int("A whole number").min(0, "From 0").max(100, "At most 100"),
  prices: z
    .array(
      z.object({
        duration_type: z.string().min(1),
        price: z.coerce.number<number>().min(0, "Cannot be negative"),
        currency: z.string().trim().length(3, "3-letter code").toUpperCase(),
        external_slug: z.string().trim().min(1, "Store product ID is required"),
      }),
    )
    .refine((ps) => new Set(ps.map((p) => p.duration_type)).size === ps.length, "One price per duration"),
  features: z.array(
    z.object({
      feature_key: z.string().trim().min(1, "Key is required"),
      display_title: z.string().trim(),
      category: z.string().trim(),
      icon: z.string().trim(),
      is_consumable: z.boolean(),
      amount: z.coerce.number<number>().int().min(0),
      is_active: z.boolean(),
    }),
  ),
});
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;

export function PlanForm({ plan, onDone }: { plan?: Plan; onDone: () => void }) {
  const save = useSavePlan();
  const { data: meta } = useMeta();
  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: plan?.name ?? "",
      is_active: plan?.is_active ?? true,
      rank: plan?.rank ?? 0,
      prices:
        plan?.prices.map(({ duration_type, price, currency, external_slug }) => ({
          duration_type,
          price,
          currency,
          external_slug,
        })) ?? [],
      features:
        plan?.features.map(({ feature_key, display_title, category, icon, is_consumable, amount, is_active }) => ({
          feature_key,
          display_title,
          category,
          icon,
          is_consumable,
          amount,
          is_active,
        })) ?? [],
    },
  });
  const prices = useFieldArray({ control: form.control, name: "prices" });
  const features = useFieldArray({ control: form.control, name: "features" });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    await save
      .mutateAsync({ id: plan?.id, ...values })
      .then(onDone)
      .catch(() => undefined);
  });

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <div className="grid grid-cols-[1fr_6rem_auto] items-end gap-4">
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="plan-name">Name</FieldLabel>
            <Input id="plan-name" aria-invalid={!!errors.name} {...form.register("name")} />
            <FieldError errors={[errors.name]} />
          </Field>
          <Field data-invalid={!!errors.rank}>
            <FieldLabel htmlFor="plan-rank">Rank</FieldLabel>
            <Input
              id="plan-rank"
              type="number"
              min={0}
              max={100}
              aria-invalid={!!errors.rank}
              {...form.register("rank")}
            />
            <FieldError errors={[errors.rank]} />
          </Field>
          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="is_active"
              render={({ field }) => <Switch id="plan-active" checked={field.value} onCheckedChange={field.onChange} />}
            />
            <FieldLabel htmlFor="plan-active">Active</FieldLabel>
          </Field>
        </div>

        <FieldDescription className="-mt-2">
          Rank orders the plans by tier, higher is more (Plus 1, Premium 2, Ultimate 3). A promotion never moves a
          subscriber to a lower plan.
        </FieldDescription>

        <FieldSet>
          <FieldLegend variant="label">Prices</FieldLegend>
          {prices.fields.map((f, i) => (
            <div key={f.id} className="grid grid-cols-[8rem_6rem_5rem_1fr_auto] items-start gap-2">
              <Controller
                control={form.control}
                name={`prices.${i}.duration_type`}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Duration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(meta?.duration_types ?? []).map((d) => (
                        <SelectItem key={d} value={d}>
                          {humanize(d)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <Input type="number" step="0.01" aria-label="Price" {...form.register(`prices.${i}.price`)} />
              <Input aria-label="Currency" {...form.register(`prices.${i}.currency`)} />
              <div>
                <Input
                  placeholder="Store product ID"
                  aria-label="Store product ID"
                  aria-invalid={!!errors.prices?.[i]?.external_slug}
                  {...form.register(`prices.${i}.external_slug`)}
                />
                <FieldError
                  errors={[errors.prices?.[i]?.external_slug, errors.prices?.[i]?.currency, errors.prices?.[i]?.price]}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => prices.remove(i)}
                aria-label="Remove price"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <FieldError errors={[errors.prices?.root]} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => prices.append({ duration_type: "monthly", price: 0, currency: "USD", external_slug: "" })}
          >
            <Plus /> Add price
          </Button>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Features</FieldLegend>
          {features.fields.map((f, i) => (
            <div key={f.id} className="space-y-2 rounded-lg border p-3">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="feature_key"
                  aria-label="Feature key"
                  aria-invalid={!!errors.features?.[i]?.feature_key}
                  {...form.register(`features.${i}.feature_key`)}
                />
                <Input
                  placeholder="Title shown in the app"
                  aria-label="Title"
                  {...form.register(`features.${i}.display_title`)}
                />
                <Input placeholder="Category" aria-label="Category" {...form.register(`features.${i}.category`)} />
                <Input placeholder="Icon" aria-label="Icon" {...form.register(`features.${i}.icon`)} />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <Controller
                    control={form.control}
                    name={`features.${i}.is_active`}
                    render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
                  />
                  Active
                </label>
                <label className="flex items-center gap-2">
                  <Controller
                    control={form.control}
                    name={`features.${i}.is_consumable`}
                    render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
                  />
                  Grants items
                </label>
                <label className="flex items-center gap-2">
                  Amount <Input type="number" className="w-20" {...form.register(`features.${i}.amount`)} />
                </label>
                <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => features.remove(i)}>
                  <Trash2 /> Remove
                </Button>
              </div>
              <FieldError errors={[errors.features?.[i]?.feature_key]} />
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() =>
              features.append({
                feature_key: "",
                display_title: "",
                category: "General",
                icon: "",
                is_consumable: false,
                amount: 0,
                is_active: true,
              })
            }
          >
            <Plus /> Add feature
          </Button>
        </FieldSet>

        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save plan"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
