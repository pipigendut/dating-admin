"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { type ProductInput, usePlans, useSaveProduct } from "@/features/catalog/api";
import { ITEMS } from "@/features/promotions/format";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { Product, ProductKind } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine((s) => /^\d+$/.test(s) && Number(s) >= min && Number(s) <= max, `A whole number from ${min} to ${max}`);

export const productSchema = z
  .object({
    kind: z.enum(["subscription", "consumable"]),
    code: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{1,64}$/, "Lower case letters, digits and _, e.g. premium_1m"),
    name: z.string().trim().min(1, "Give the product a name").max(120, "At most 120 characters"),
    plan_id: z.string(),
    days: z.string().trim(),
    item_type: z.enum(["boost", "crush"]),
    amount: z.string().trim(),
    price: z.string().trim(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "A three-letter code, e.g. IDR"),
    apple_product_id: z.string().trim(),
    google_product_id: z.string().trim(),
    is_active: z.boolean(),
    sort_order: z
      .string()
      .trim()
      .regex(/^-?\d{1,9}$/, "A whole number"),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.kind === "subscription") {
      if (!v.plan_id) issue("plan_id", "Pick a plan");
      if (wholeNumber(1, 3650).safeParse(v.days).error) issue("days", "A whole number from 1 to 3650");
    } else if (wholeNumber(1, 1000).safeParse(v.amount).error) {
      issue("amount", "A whole number from 1 to 1000");
    }
    // Rupiah has no cents; other currencies at most two decimals.
    const price = v.currency === "IDR" ? /^\d{1,12}$/ : /^\d{1,12}(\.\d{1,2})?$/;
    if (!price.test(v.price)) issue("price", v.currency === "IDR" ? "Whole rupiah, zero or more" : "Zero or more");
  });
type Input = z.input<typeof productSchema>;
type Values = z.output<typeof productSchema>;

/** The request body for the form's values: only the fields of its kind are set. */
export function toProductBody(v: Values): ProductInput {
  const subscription = v.kind === "subscription";
  return {
    code: v.code,
    name: v.name,
    kind: v.kind,
    plan_id: subscription ? v.plan_id : null,
    days: subscription ? Number(v.days) : 0,
    item_type: subscription ? "" : v.item_type,
    amount: subscription ? 0 : Number(v.amount),
    price: Number(v.price),
    currency: v.currency,
    apple_product_id: v.apple_product_id,
    google_product_id: v.google_product_id,
    is_active: v.is_active,
    sort_order: Number(v.sort_order),
  };
}

function toValues(p: Product): Input {
  return {
    kind: p.kind,
    code: p.code,
    name: p.name,
    plan_id: p.plan_id ?? "",
    days: String(p.days ?? 30),
    item_type: p.item_type ?? "boost",
    amount: String(p.amount ?? 1),
    price: String(p.price),
    currency: p.currency,
    apple_product_id: p.apple_product_id ?? "",
    google_product_id: p.google_product_id ?? "",
    is_active: p.is_active,
    sort_order: String(p.sort_order),
  };
}

/** "Rp" for IDR, "$" for USD; nothing while the code is not a currency yet. */
function currencySymbol(currency: string): string | undefined {
  if (!/^[A-Z]{3}$/i.test(currency)) return undefined;
  try {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value;
  } catch {
    return undefined;
  }
}

const KINDS: { value: ProductKind; title: string; description: string }[] = [
  { value: "subscription", title: "Subscription", description: "Days of a plan." },
  { value: "consumable", title: "Boosts or Crushes", description: "A pack of items." },
];

const TAKEN = "The code or a store product ID is already used by another product.";

export function ProductForm({
  product,
  sortOrder = 0,
  onDone,
}: {
  product?: Product;
  /** The sort order a new product starts with. */
  sortOrder?: number;
  onDone: () => void;
}) {
  const save = useSaveProduct();
  const { data: plans } = usePlans();
  const editing = !!product;
  const form = useForm<Input, unknown, Values>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? toValues(product)
      : {
          kind: "subscription",
          code: "",
          name: "",
          plan_id: "",
          days: "30",
          item_type: "boost",
          amount: "1",
          price: "",
          currency: "IDR",
          apple_product_id: "",
          google_product_id: "",
          is_active: true,
          sort_order: String(sortOrder),
        },
  });
  const { errors, isSubmitting } = form.formState;
  const [kind, currency] = useWatch({ control: form.control, name: ["kind", "currency"] });
  const symbol = currencySymbol(currency);
  const sortedPlans = plans?.toSorted((a, b) => a.rank - b.rank) ?? [];

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: product?.id, ...toProductBody(values) });
      onDone();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError(editing ? "root" : "code", { message: TAKEN });
      } else if (error instanceof ApiError && error.status === 400) {
        form.setError("root", { message: errorMessage(error) });
      } else {
        toast.error(errorMessage(error));
      }
    }
  });

  const storeId = (name: "apple_product_id" | "google_product_id", label: string) => (
    <Field>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
        className="font-mono"
        placeholder={editing ? "Not sold there" : "premium_1m"}
        {...form.register(name)}
      />
    </Field>
  );

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup>
        <FieldSet>
          <FieldLegend variant="label">Kind</FieldLegend>
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={field.onChange} disabled={editing} className="grid-cols-2">
                {KINDS.map((k) => (
                  <FieldLabel key={k.value} htmlFor={`kind-${k.value}`}>
                    <Field orientation="horizontal" data-disabled={editing}>
                      <RadioGroupItem value={k.value} id={`kind-${k.value}`} />
                      <FieldContent>
                        <FieldTitle>{k.title}</FieldTitle>
                        <FieldDescription>{k.description}</FieldDescription>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            )}
          />
        </FieldSet>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.code} data-disabled={editing}>
            <FieldLabel htmlFor="code">Code</FieldLabel>
            <Input
              id="code"
              className="font-mono"
              disabled={editing}
              aria-invalid={!!errors.code}
              {...form.register("code")}
            />
            <FieldDescription>
              {editing
                ? "The code and kind stay as created: orders and the report know the product by them."
                : "Lower case, digits and _. Orders and the report name it."}
            </FieldDescription>
            <FieldError errors={[errors.code]} />
          </Field>
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input id="name" maxLength={120} aria-invalid={!!errors.name} {...form.register("name")} />
            <FieldDescription>Shown in the app and on receipts.</FieldDescription>
            <FieldError errors={[errors.name]} />
          </Field>
        </div>

        {kind === "subscription" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.plan_id}>
              <FieldLabel htmlFor="plan_id">Plan</FieldLabel>
              <Controller
                control={form.control}
                name="plan_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="plan_id" className="w-full" aria-invalid={!!errors.plan_id}>
                      <SelectValue placeholder="Pick a plan" />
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
              <FieldError errors={[errors.plan_id]} />
            </Field>
            <Field data-invalid={!!errors.days}>
              <FieldLabel htmlFor="days">Days</FieldLabel>
              <Input
                id="days"
                type="number"
                min={1}
                max={3650}
                className="tabular-nums"
                aria-invalid={!!errors.days}
                {...form.register("days")}
              />
              <FieldDescription>Added to the subscription.</FieldDescription>
              <FieldError errors={[errors.days]} />
            </Field>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="item_type">Item</FieldLabel>
              <Controller
                control={form.control}
                name="item_type"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="item_type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ITEMS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.one}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field data-invalid={!!errors.amount}>
              <FieldLabel htmlFor="amount">Amount</FieldLabel>
              <Input
                id="amount"
                type="number"
                min={1}
                max={1000}
                className="tabular-nums"
                aria-invalid={!!errors.amount}
                {...form.register("amount")}
              />
              <FieldDescription>Items added per purchase.</FieldDescription>
              <FieldError errors={[errors.amount]} />
            </Field>
          </div>
        )}

        <div className="grid grid-cols-[1fr_6rem] gap-4">
          <Field data-invalid={!!errors.price}>
            <FieldLabel htmlFor="price">Price</FieldLabel>
            <div className="relative">
              {symbol && (
                <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm">
                  {symbol}
                </span>
              )}
              <Input
                id="price"
                inputMode="decimal"
                className={cn("tabular-nums", symbol && (symbol.length > 1 ? "pl-9" : "pl-6"))}
                aria-invalid={!!errors.price}
                {...form.register("price")}
              />
            </div>
            <FieldDescription>What the web charges. Stores charge their own price tiers.</FieldDescription>
            <FieldError errors={[errors.price]} />
          </Field>
          <Field data-invalid={!!errors.currency}>
            <FieldLabel htmlFor="currency">Currency</FieldLabel>
            <Input
              id="currency"
              maxLength={3}
              className="font-mono uppercase"
              aria-invalid={!!errors.currency}
              {...form.register("currency")}
            />
            <FieldError errors={[errors.currency]} />
          </Field>
        </div>

        <FieldSet>
          <FieldLegend variant="label" className="mb-0">
            Store products
          </FieldLegend>
          <FieldDescription>
            The IDs in App Store Connect and Google Play Console. Leave empty when it is sold on the web only.
          </FieldDescription>
          <div className="grid gap-4 sm:grid-cols-2">
            {storeId("apple_product_id", "App Store ID")}
            {storeId("google_product_id", "Google Play ID")}
          </div>
        </FieldSet>

        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.sort_order}>
            <FieldLabel htmlFor="sort_order">Sort order</FieldLabel>
            <Input
              id="sort_order"
              type="number"
              className="tabular-nums"
              aria-invalid={!!errors.sort_order}
              {...form.register("sort_order")}
            />
            <FieldDescription>Lower comes first in the app.</FieldDescription>
            <FieldError errors={[errors.sort_order]} />
          </Field>
          <Field orientation="horizontal" className="sm:pb-6">
            <Controller
              control={form.control}
              name="is_active"
              render={({ field }) => <Switch id="is_active" checked={field.value} onCheckedChange={field.onChange} />}
            />
            <FieldContent>
              <FieldLabel htmlFor="is_active">On sale</FieldLabel>
              <FieldDescription>Off hides it from the app. Bought ones are kept.</FieldDescription>
            </FieldContent>
          </Field>
        </div>

        {errors.root && (
          <p role="alert" className="text-destructive text-sm">
            {errors.root.message}
          </p>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : editing ? "Save" : "Create product"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}
