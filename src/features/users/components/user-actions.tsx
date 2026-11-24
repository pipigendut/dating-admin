"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/shared/form-dialog";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMeta } from "@/features/auth/api";
import { usePlans } from "@/features/catalog/api";
import { useBanUser, useGrantConsumable, useGrantSubscription } from "@/features/users/api";
import type { UserDetail } from "@/lib/api/types";
import { humanize } from "@/lib/format";

// ---- ban ---------------------------------------------------------------------

const banSchema = z.object({ reason: z.string().trim().min(3, "Give a reason (at least 3 characters)") });

export function BanUserDialog({ user, trigger }: { user: UserDetail; trigger: ReactNode }) {
  const ban = useBanUser(user.id);
  return (
    <FormDialog
      trigger={trigger}
      title={`Ban ${user.full_name}`}
      description="They are signed out everywhere and cannot sign in until the ban is lifted. The reason is recorded in the audit log."
    >
      {(close) => (
        <BanForm
          onSubmit={async (reason) => {
            await ban.mutateAsync(reason);
            close();
          }}
        />
      )}
    </FormDialog>
  );
}

function BanForm({ onSubmit }: { onSubmit: (reason: string) => Promise<void> }) {
  const form = useForm<z.infer<typeof banSchema>>({ resolver: zodResolver(banSchema), defaultValues: { reason: "" } });
  const { errors, isSubmitting } = form.formState;
  return (
    <form onSubmit={form.handleSubmit(async ({ reason }) => onSubmit(reason).catch(() => undefined))}>
      <FieldGroup>
        <Field data-invalid={!!errors.reason}>
          <FieldLabel htmlFor="reason">Reason</FieldLabel>
          <Textarea id="reason" rows={3} aria-invalid={!!errors.reason} {...form.register("reason")} />
          <FieldError errors={[errors.reason]} />
        </Field>
        <DialogFooter>
          <Button type="submit" variant="destructive" disabled={isSubmitting}>
            {isSubmitting ? "Banning…" : "Ban user"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

// ---- grant subscription --------------------------------------------------------

const subscriptionSchema = z.object({
  plan_id: z.string().min(1, "Choose a plan"),
  days: z.coerce.number<number>().int().min(1, "At least 1 day").max(3650, "At most 3650 days"),
});

export function GrantSubscriptionDialog({ user, trigger }: { user: UserDetail; trigger: ReactNode }) {
  return (
    <FormDialog
      trigger={trigger}
      title="Grant a subscription"
      description="Starts today and replaces the user's current plan, if any."
    >
      {(close) => <GrantSubscriptionForm user={user} onDone={close} />}
    </FormDialog>
  );
}

function GrantSubscriptionForm({ user, onDone }: { user: UserDetail; onDone: () => void }) {
  const grant = useGrantSubscription(user.id);
  const { data: plans } = usePlans();
  const form = useForm<z.infer<typeof subscriptionSchema>>({
    resolver: zodResolver(subscriptionSchema),
    defaultValues: { plan_id: user.subscription?.plan_id ?? "", days: 30 },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    await grant
      .mutateAsync(values)
      .then(onDone)
      .catch(() => undefined);
  });

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
        <Field data-invalid={!!errors.plan_id}>
          <FieldLabel>Plan</FieldLabel>
          <Controller
            control={form.control}
            name="plan_id"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger aria-invalid={!!errors.plan_id}>
                  <SelectValue placeholder="Choose a plan" />
                </SelectTrigger>
                <SelectContent>
                  {plans
                    ?.filter((p) => p.is_active)
                    .map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.plan_id]} />
        </Field>
        <Field data-invalid={!!errors.days}>
          <FieldLabel htmlFor="days">Duration (days)</FieldLabel>
          <Input id="days" type="number" min={1} max={3650} aria-invalid={!!errors.days} {...form.register("days")} />
          <FieldError errors={[errors.days]} />
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Granting…" : "Grant"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

// ---- grant consumables ---------------------------------------------------------

const consumableSchema = z.object({
  item_type: z.string().min(1),
  amount: z.coerce
    .number<number>()
    .int("Whole numbers only")
    .refine((n) => n !== 0, "Cannot be zero")
    .refine((n) => Math.abs(n) <= 1000, "At most 1000 at a time"),
});

export function GrantConsumableDialog({ user, trigger }: { user: UserDetail; trigger: ReactNode }) {
  return (
    <FormDialog
      trigger={trigger}
      title="Adjust boosts and crushes"
      description="Use a negative amount to take items away. The balance never goes below zero."
    >
      {(close) => <GrantConsumableForm user={user} onDone={close} />}
    </FormDialog>
  );
}

function GrantConsumableForm({ user, onDone }: { user: UserDetail; onDone: () => void }) {
  const grant = useGrantConsumable(user.id);
  const { data: meta } = useMeta();
  const form = useForm<z.infer<typeof consumableSchema>>({
    resolver: zodResolver(consumableSchema),
    defaultValues: { item_type: "boost", amount: 1 },
  });
  const { errors, isSubmitting } = form.formState;
  const itemType = useWatch({ control: form.control, name: "item_type" });

  const onSubmit = form.handleSubmit(async (values) => {
    await grant
      .mutateAsync(values)
      .then(onDone)
      .catch(() => undefined);
  });

  return (
    <form onSubmit={onSubmit}>
      <FieldGroup>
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
          <FieldDescription>Current balance: {user.consumables[itemType] ?? 0}</FieldDescription>
        </Field>
        <Field data-invalid={!!errors.amount}>
          <FieldLabel htmlFor="amount">Amount</FieldLabel>
          <Input id="amount" type="number" aria-invalid={!!errors.amount} {...form.register("amount")} />
          <FieldError errors={[errors.amount]} />
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
