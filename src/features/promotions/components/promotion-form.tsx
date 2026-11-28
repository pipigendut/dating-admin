"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { usePlans } from "@/features/catalog/api";
import { type PromotionInput, type RewardInput, useSavePromotion } from "@/features/promotions/api";
import { ITEMS } from "@/features/promotions/format";
import { limit, toLimitInput } from "@/features/promotions/limit";
import type { ConsumableItem, PromotionDetail, PromotionTrigger } from "@/lib/api/types";
import { toLocalInput } from "@/lib/format";

const MAX_REWARDS = 10;

const reward = z
  .object({
    kind: z.enum(["subscription", "consumable"]),
    plan_id: z.string(),
    item_type: z.enum(["boost", "crush"]),
    // Days for a subscription, the amount for an item.
    quantity: z.string().trim(),
  })
  .superRefine((r, ctx) => {
    const max = r.kind === "subscription" ? 3650 : 1000;
    const n = Number(r.quantity);
    if (!/^\d+$/.test(r.quantity) || n < 1 || n > max)
      ctx.addIssue({ code: "custom", path: ["quantity"], message: `A whole number from 1 to ${max}` });
    if (r.kind === "subscription" && !r.plan_id)
      ctx.addIssue({ code: "custom", path: ["plan_id"], message: "Pick a plan" });
  });

const schema = z
  .object({
    name: z.string().trim().min(1, "Give the promotion a name").max(120),
    description: z.string().trim().max(2000),
    trigger: z.enum(["code", "registration"]),
    starts_at: z.string(),
    ends_at: z.string(),
    is_active: z.boolean(),
    max_total: limit,
    max_per_user: limit,
    rewards: z
      .array(reward)
      .min(1, "Add at least one reward")
      .max(MAX_REWARDS)
      .refine((rs) => rs.filter((r) => r.kind === "subscription").length <= 1, "At most one subscription reward")
      .refine((rs) => {
        const items = rs.filter((r) => r.kind === "consumable").map((r) => r.item_type);
        return new Set(items).size === items.length;
      }, "Each item once; give one reward with the total"),
  })
  .refine((v) => !v.starts_at || !v.ends_at || new Date(v.ends_at) > new Date(v.starts_at), {
    message: "It must end after it starts",
    path: ["ends_at"],
  });
type Input = z.input<typeof schema>;
type Values = z.output<typeof schema>;
type RewardRow = Input["rewards"][number];

function toRow(r: PromotionDetail["rewards"][number]): RewardRow {
  return r.kind === "subscription"
    ? { kind: r.kind, plan_id: r.plan_id, item_type: "boost", quantity: String(r.days) }
    : { kind: r.kind, plan_id: "", item_type: r.item_type, quantity: String(r.amount) };
}

function toReward(r: Values["rewards"][number]): RewardInput {
  return r.kind === "subscription"
    ? { kind: r.kind, plan_id: r.plan_id, days: Number(r.quantity) }
    : { kind: r.kind, item_type: r.item_type, amount: Number(r.quantity) };
}

/** The request body for the form's values. */
export function toBody(v: Values): PromotionInput {
  return {
    name: v.name,
    description: v.description,
    trigger: v.trigger,
    starts_at: v.starts_at ? new Date(v.starts_at).toISOString() : null,
    ends_at: v.ends_at ? new Date(v.ends_at).toISOString() : null,
    is_active: v.is_active,
    max_total: v.max_total,
    max_per_user: v.max_per_user,
    rewards: v.rewards.map(toReward),
  };
}

const TRIGGERS: { value: PromotionTrigger; title: string; description: string }[] = [
  { value: "code", title: "Code", description: "Users type one of its codes." },
  { value: "registration", title: "Registration", description: "Given on sign-up. No codes." },
];

export function PromotionForm({ promotion, onDone }: { promotion?: PromotionDetail; onDone: () => void }) {
  const save = useSavePromotion();
  const router = useRouter();
  const { data: plans } = usePlans();
  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: promotion?.name ?? "",
      description: promotion?.description ?? "",
      trigger: promotion?.trigger ?? "code",
      starts_at: toLocalInput(promotion?.starts_at),
      ends_at: toLocalInput(promotion?.ends_at),
      is_active: promotion?.is_active ?? true,
      max_total: promotion ? toLimitInput(promotion.max_total) : "",
      max_per_user: promotion ? toLimitInput(promotion.max_per_user) : "1",
      rewards: promotion?.rewards.map(toRow) ?? [
        { kind: "subscription", plan_id: "", item_type: "boost", quantity: "7" },
      ],
    },
  });
  const rewards = useFieldArray({ control: form.control, name: "rewards" });
  const rows = useWatch({ control: form.control, name: "rewards" });
  const { errors, isSubmitting } = form.formState;
  const sortedPlans = plans?.toSorted((a, b) => a.rank - b.rank) ?? [];

  /** A new row is a subscription if there is none yet, else an item not given yet. */
  function addReward() {
    if (!rows.some((r) => r.kind === "subscription")) {
      rewards.append({ kind: "subscription", plan_id: "", item_type: "boost", quantity: "7" });
      return;
    }
    const used = new Set(rows.filter((r) => r.kind === "consumable").map((r) => r.item_type));
    const item: ConsumableItem = ITEMS.find((i) => !used.has(i.value))?.value ?? "boost";
    rewards.append({ kind: "consumable", plan_id: "", item_type: item, quantity: "1" });
  }

  const onSubmit = form.handleSubmit(async (values) => {
    await save
      .mutateAsync({ id: promotion?.id, ...toBody(values) })
      .then((saved) => {
        onDone();
        if (!promotion) router.push(`/promotions/${saved.id}`);
      })
      .catch(() => undefined);
  });

  const limitField = (name: "max_total" | "max_per_user", label: string) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input id={name} type="number" min={1} aria-invalid={!!errors[name]} {...form.register(name)} />
      <FieldDescription>Leave empty for no limit.</FieldDescription>
      <FieldError errors={[errors[name]]} />
    </Field>
  );

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input
            id="name"
            placeholder="Shown to the user after redeeming"
            aria-invalid={!!errors.name}
            {...form.register("name")}
          />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="description">Description</FieldLabel>
          <Textarea
            id="description"
            rows={2}
            placeholder="Optional, also shown in the app"
            {...form.register("description")}
          />
        </Field>

        <FieldSet>
          <FieldLegend variant="label">Trigger</FieldLegend>
          <Controller
            control={form.control}
            name="trigger"
            render={({ field }) => (
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                disabled={!!promotion}
                className="grid-cols-2"
              >
                {TRIGGERS.map((t) => (
                  <FieldLabel key={t.value} htmlFor={`trigger-${t.value}`}>
                    <Field orientation="horizontal" data-disabled={!!promotion}>
                      <RadioGroupItem value={t.value} id={`trigger-${t.value}`} />
                      <FieldContent>
                        <FieldTitle>{t.title}</FieldTitle>
                        <FieldDescription>{t.description}</FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            )}
          />
          {promotion && <FieldDescription>The trigger cannot change after creating.</FieldDescription>}
        </FieldSet>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="starts_at">Starts</FieldLabel>
            <Input id="starts_at" type="datetime-local" {...form.register("starts_at")} />
          </Field>
          <Field data-invalid={!!errors.ends_at}>
            <FieldLabel htmlFor="ends_at">Ends</FieldLabel>
            <Input id="ends_at" type="datetime-local" aria-invalid={!!errors.ends_at} {...form.register("ends_at")} />
            <FieldError errors={[errors.ends_at]} />
          </Field>
        </div>
        <FieldDescription className="-mt-3">Leave empty to start now and never end.</FieldDescription>

        <Field orientation="horizontal">
          <Controller
            control={form.control}
            name="is_active"
            render={({ field }) => <Switch id="is_active" checked={field.value} onCheckedChange={field.onChange} />}
          />
          <FieldContent>
            <FieldLabel htmlFor="is_active">Active</FieldLabel>
            <FieldDescription>Paused promotions accept no codes.</FieldDescription>
          </FieldContent>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          {limitField("max_total", "Max redemptions")}
          {limitField("max_per_user", "Max per user")}
        </div>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend variant="label" className="mb-0">
            Rewards
          </FieldLegend>
          <FieldDescription>Subscription days extend a running plan and never downgrade it.</FieldDescription>
          <ul className="flex flex-col gap-2">
            {rewards.fields.map((f, i) => {
              const row = rows[i] ?? f;
              const n = i + 1;
              const rowErrors = errors.rewards?.[i];
              const subscription = row.kind === "subscription";
              return (
                <li key={f.id} className="space-y-1">
                  <div className="grid grid-cols-[8.5rem_1fr_7.5rem_auto] items-center gap-2">
                    <Controller
                      control={form.control}
                      name={`rewards.${i}.kind`}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="w-full" aria-label={`Kind, reward ${n}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="subscription">Subscription</SelectItem>
                            <SelectItem value="consumable">Item</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {subscription ? (
                      <Controller
                        control={form.control}
                        name={`rewards.${i}.plan_id`}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger
                              className="w-full"
                              aria-label={`Plan, reward ${n}`}
                              aria-invalid={!!rowErrors?.plan_id}
                            >
                              <SelectValue placeholder="Plan" />
                            </SelectTrigger>
                            <SelectContent>
                              {sortedPlans.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name}
                                  {!p.is_active && " (hidden)"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    ) : (
                      <Controller
                        control={form.control}
                        name={`rewards.${i}.item_type`}
                        render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger className="w-full" aria-label={`Item, reward ${n}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ITEMS.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  {item.many}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    )}
                    <div className="relative">
                      <Input
                        type="number"
                        min={1}
                        className="pr-16 tabular-nums"
                        aria-label={`${subscription ? "Days" : "Amount"}, reward ${n}`}
                        aria-invalid={!!rowErrors?.quantity}
                        {...form.register(`rewards.${i}.quantity`)}
                      />
                      <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm">
                        {subscription ? "days" : "amount"}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground"
                      aria-label={`Remove reward ${n}`}
                      onClick={() => rewards.remove(i)}
                    >
                      <X />
                    </Button>
                  </div>
                  <FieldError errors={[rowErrors?.plan_id, rowErrors?.quantity]} />
                </li>
              );
            })}
          </ul>
          <FieldError errors={[errors.rewards?.root ?? errors.rewards]} />
          {rewards.fields.length < MAX_REWARDS && (
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={addReward}>
              <Plus /> Add reward
            </Button>
          )}
        </FieldSet>

        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : promotion ? "Save" : "Create promotion"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
