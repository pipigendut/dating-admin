"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSetProviderFee } from "@/features/payments/api";
import { FEE_CURRENCY, feeOn, feeSchema, type FeeValues, toFee } from "@/features/payments/fee";
import type { PaymentMethod } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";

/** The order the preview shows the fee on. */
const SAMPLE = 20_000;

const toValues = (method: PaymentMethod, providerId: string): FeeValues => {
  const support = method.supports.find((s) => s.provider_id === providerId);
  return {
    provider_id: providerId,
    fee_flat: String(support?.fee_flat ?? 0),
    fee_percent: String(support?.fee_percent ?? 0).replace(".", ","),
  };
};

/** "On a Rp 20.000 order: Rp 140 fee, Rp 19.860 left." while the inputs are valid. */
function Preview({ flat, percent }: { flat: string; percent: string }) {
  const values = { provider_id: "-", fee_flat: flat, fee_percent: percent };
  if (!feeSchema.safeParse(values).success) return null;
  const { fee_flat, fee_percent } = toFee(values);
  const fee = feeOn(SAMPLE, fee_flat, fee_percent);
  return (
    <p className="bg-muted text-muted-foreground rounded-md px-3 py-2 text-sm" aria-live="polite">
      On a {formatMoney(SAMPLE, FEE_CURRENCY)} order: {formatMoney(fee, FEE_CURRENCY)} fee,{" "}
      {formatMoney(SAMPLE - fee, FEE_CURRENCY)} left.
    </p>
  );
}

/**
 * What a provider charges for `method`: a flat amount plus a percentage of
 * the order. Starts on the method's own provider; another supporting
 * provider's fee can be set ahead of switching to it.
 */
export function FeeForm({ method, onDone }: { method: PaymentMethod; onDone: () => void }) {
  const save = useSetProviderFee();
  const first = method.provider_id ?? method.supports[0]?.provider_id ?? "";
  const form = useForm<FeeValues>({ resolver: zodResolver(feeSchema), defaultValues: toValues(method, first) });
  const { errors, isSubmitting } = form.formState;
  const [flat, percent] = useWatch({ control: form.control, name: ["fee_flat", "fee_percent"] });

  const onSubmit = form.handleSubmit(async (values) => {
    await save
      .mutateAsync({ method_id: method.id, provider_id: values.provider_id, ...toFee(values) })
      .then(onDone)
      .catch(() => undefined);
  });

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup>
        {method.supports.length > 1 && (
          <Field>
            <FieldLabel htmlFor="fee-provider">Provider</FieldLabel>
            <Controller
              control={form.control}
              name="provider_id"
              render={({ field }) => (
                <Select value={field.value} onValueChange={(id) => form.reset(toValues(method, id))}>
                  <SelectTrigger id="fee-provider" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {method.supports.map((s) => (
                      <SelectItem key={s.provider_id} value={s.provider_id}>
                        {s.provider_name}
                        {s.provider_id === method.provider_id && " (in use)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.fee_percent}>
            <FieldLabel htmlFor="fee_percent">Percentage</FieldLabel>
            <div className="relative">
              <Input
                id="fee_percent"
                inputMode="decimal"
                className="pr-7 tabular-nums"
                aria-invalid={!!errors.fee_percent}
                {...form.register("fee_percent")}
              />
              <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm">
                %
              </span>
            </div>
            <FieldDescription>Of the order amount, e.g. 0,7.</FieldDescription>
            <FieldError errors={[errors.fee_percent]} />
          </Field>
          <Field data-invalid={!!errors.fee_flat}>
            <FieldLabel htmlFor="fee_flat">Flat amount</FieldLabel>
            <div className="relative">
              <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm">
                Rp
              </span>
              <Input
                id="fee_flat"
                inputMode="numeric"
                className="pl-9 tabular-nums"
                aria-invalid={!!errors.fee_flat}
                {...form.register("fee_flat")}
              />
            </div>
            <FieldDescription>Per order, on top of the percentage.</FieldDescription>
            <FieldError errors={[errors.fee_flat]} />
          </Field>
        </div>
        <Preview flat={flat} percent={percent} />
        <FieldDescription>
          Recorded on orders whose provider does not report its fee, and summed in the revenue report. Orders already
          paid keep theirs.
        </FieldDescription>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save fee"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
