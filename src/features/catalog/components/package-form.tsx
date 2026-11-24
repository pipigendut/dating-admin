"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useMeta } from "@/features/auth/api";
import { useSavePackage } from "@/features/catalog/api";
import type { ConsumablePackage } from "@/lib/api/types";
import { humanize } from "@/lib/format";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  item_type: z.string().min(1),
  amount: z.coerce.number<number>().int().min(1, "At least 1"),
  price: z.coerce.number<number>().min(0, "Cannot be negative"),
  is_active: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function PackageForm({ pkg, onDone }: { pkg?: ConsumablePackage; onDone: () => void }) {
  const save = useSavePackage();
  const { data: meta } = useMeta();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: pkg?.name ?? "",
      item_type: pkg?.item_type ?? "boost",
      amount: pkg?.amount ?? 1,
      price: pkg?.price ?? 0,
      is_active: pkg?.is_active ?? true,
    },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit(async (v) =>
        save
          .mutateAsync({ id: pkg?.id, ...v })
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="pkg-name">Name</FieldLabel>
          <Input id="pkg-name" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <div className="grid grid-cols-3 gap-4">
          <Field>
            <FieldLabel>Item</FieldLabel>
            <Controller
              control={form.control}
              name="item_type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(meta?.consumable_types ?? ["boost", "crush"]).map((t) => (
                      <SelectItem key={t} value={t}>
                        {humanize(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field data-invalid={!!errors.amount}>
            <FieldLabel htmlFor="pkg-amount">Amount</FieldLabel>
            <Input id="pkg-amount" type="number" {...form.register("amount")} />
            <FieldError errors={[errors.amount]} />
          </Field>
          <Field data-invalid={!!errors.price}>
            <FieldLabel htmlFor="pkg-price">Price</FieldLabel>
            <Input id="pkg-price" type="number" step="0.01" {...form.register("price")} />
            <FieldError errors={[errors.price]} />
          </Field>
        </div>
        <Field orientation="horizontal">
          <Controller
            control={form.control}
            name="is_active"
            render={({ field }) => <Switch id="pkg-active" checked={field.value} onCheckedChange={field.onChange} />}
          />
          <FieldLabel htmlFor="pkg-active">Available for purchase</FieldLabel>
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save package"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
