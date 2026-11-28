"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, Copy, Download, Info } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type CodesInput, useCreateCodes, useUpdateCode } from "@/features/promotions/api";
import { limit, toLimitInput } from "@/features/promotions/limit";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { PromoCode } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";

/** Codes are saved in capitals without spaces; the backend does the same. */
const normalize = (code: string) => code.replace(/\s+/g, "").toUpperCase();

/** Sends the codes request; a taken code shows on the code field, anything else under the form. */
function useCodesSubmit(promotionId: string, setError: (message: string, conflict: boolean) => void) {
  const create = useCreateCodes(promotionId);
  return (body: CodesInput) =>
    create.mutateAsync(body).catch((error: unknown) => {
      setError(errorMessage(error), error instanceof ApiError && error.status === 409);
      return undefined;
    });
}

const addSchema = z.object({
  code: z
    .string()
    .transform(normalize)
    .refine((v) => /^[A-Z0-9-]{4,64}$/.test(v), "Letters, digits and dashes, 4–64 characters"),
  max_redemptions: limit,
});

export function AddCodeForm({ promotionId, onDone }: { promotionId: string; onDone: () => void }) {
  const form = useForm<z.input<typeof addSchema>, unknown, z.output<typeof addSchema>>({
    resolver: zodResolver(addSchema),
    defaultValues: { code: "", max_redemptions: "" },
  });
  const submit = useCodesSubmit(promotionId, (message, conflict) =>
    form.setError(conflict ? "code" : "root", { message: conflict ? "This code already exists." : message }),
  );
  const { errors, isSubmitting } = form.formState;

  return (
    <form noValidate onSubmit={form.handleSubmit(async (v) => (await submit(v)) && onDone())}>
      <FieldGroup>
        <Field data-invalid={!!errors.code}>
          <FieldLabel htmlFor="code">Code</FieldLabel>
          <Input
            id="code"
            className="font-mono tracking-wide uppercase"
            autoComplete="off"
            aria-invalid={!!errors.code}
            {...form.register("code")}
          />
          <FieldDescription>Letters, digits and dashes, 4–64 characters. Saved in capitals.</FieldDescription>
          <FieldError errors={[errors.code]} />
        </Field>
        <Field data-invalid={!!errors.max_redemptions}>
          <FieldLabel htmlFor="max_redemptions">Max uses</FieldLabel>
          <Input
            id="max_redemptions"
            type="number"
            min={1}
            aria-invalid={!!errors.max_redemptions}
            {...form.register("max_redemptions")}
          />
          <FieldDescription>Leave empty for no limit. The promotion&apos;s own limit still applies.</FieldDescription>
          <FieldError errors={[errors.max_redemptions]} />
        </Field>
        <FieldError errors={[errors.root]} />
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Adding…" : "Add code"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

const generateSchema = z.object({
  count: z.coerce.number<string>().int("A whole number").min(1, "At least 1").max(1000, "Up to 1,000"),
  max_redemptions: limit,
  prefix: z
    .string()
    .transform(normalize)
    .refine((v) => /^[A-Z0-9-]*$/.test(v), "Letters, digits and dashes"),
  length: z.coerce.number<string>().int("A whole number").min(4, "From 4").max(32, "Up to 32"),
});

/** Characters the backend picks from: no 0/O or 1/I. */
const SAMPLE = "7KQ9XM2PH8ZC4MLKP5TR2DWX9BFJQK7N";

function GeneratedCodes({ codes, onDone }: { codes: PromoCode[]; onDone: () => void }) {
  const text = codes.map((c) => c.code).join("\n");
  const shown = codes.slice(0, 10);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    toast.success(`${formatNumber(codes.length)} codes copied`);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([`code\n${text}\n`], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "promo-codes.csv" });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-4">
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={copy}>
          <Copy /> Copy all
        </Button>
        <Button type="button" variant="outline" onClick={download}>
          <Download /> Download CSV
        </Button>
      </div>
      <ul aria-label="Generated codes" className="bg-muted/50 rounded-lg border py-1.5 text-[13px]">
        {shown.map((c) => (
          <li key={c.id} className="px-2.5 py-1 font-mono">
            {c.code}
          </li>
        ))}
        {codes.length > shown.length && (
          <li className="text-muted-foreground px-2.5 py-1">and {formatNumber(codes.length - shown.length)} more</li>
        )}
      </ul>
      <DialogFooter>
        <Button type="button" onClick={onDone}>
          Done
        </Button>
      </DialogFooter>
    </div>
  );
}

function GenerateCodesForm({
  promotionId,
  onGenerated,
}: {
  promotionId: string;
  onGenerated: (codes: PromoCode[]) => void;
}) {
  const form = useForm<z.input<typeof generateSchema>, unknown, z.output<typeof generateSchema>>({
    resolver: zodResolver(generateSchema),
    defaultValues: { count: "100", max_redemptions: "1", prefix: "", length: "8" },
  });
  const submit = useCodesSubmit(promotionId, (message) => form.setError("root", { message }));
  const [count, prefix, length] = useWatch({ control: form.control, name: ["count", "prefix", "length"] });
  const { errors, isSubmitting } = form.formState;

  const n = Number(count);
  const sampleLength = Math.min(Math.max(Number(length) || 0, 4), 32);
  const example = normalize(prefix) + SAMPLE.slice(0, sampleLength);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) => {
        const codes = await submit(v);
        if (codes) onGenerated(codes);
      })}
    >
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.count}>
            <FieldLabel htmlFor="count">How many</FieldLabel>
            <Input
              id="count"
              type="number"
              min={1}
              max={1000}
              aria-invalid={!!errors.count}
              {...form.register("count")}
            />
            <FieldDescription>Up to 1,000.</FieldDescription>
            <FieldError errors={[errors.count]} />
          </Field>
          <Field data-invalid={!!errors.max_redemptions}>
            <FieldLabel htmlFor="max_redemptions">Max uses per code</FieldLabel>
            <Input
              id="max_redemptions"
              type="number"
              min={1}
              aria-invalid={!!errors.max_redemptions}
              {...form.register("max_redemptions")}
            />
            <FieldDescription>Leave empty for no limit.</FieldDescription>
            <FieldError errors={[errors.max_redemptions]} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.prefix}>
            <FieldLabel htmlFor="prefix">Prefix</FieldLabel>
            <Input
              id="prefix"
              className="font-mono tracking-wide uppercase"
              autoComplete="off"
              aria-invalid={!!errors.prefix}
              {...form.register("prefix")}
            />
            <FieldDescription>Optional, e.g. KOL-.</FieldDescription>
            <FieldError errors={[errors.prefix]} />
          </Field>
          <Field data-invalid={!!errors.length}>
            <FieldLabel htmlFor="length">Random length</FieldLabel>
            <Input
              id="length"
              type="number"
              min={4}
              max={32}
              aria-invalid={!!errors.length}
              {...form.register("length")}
            />
            <FieldDescription>4–32 characters.</FieldDescription>
            <FieldError errors={[errors.length]} />
          </Field>
        </div>
        <div className="bg-muted/50 text-muted-foreground flex gap-2 rounded-lg border p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>
            Example: <span className="text-foreground font-mono break-all">{example}</span>. Look-alike characters (0/O,
            1/I) are left out.
          </span>
        </div>
        <FieldError errors={[errors.root]} />
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? "Generating…"
              : Number.isInteger(n) && n >= 1
                ? `Generate ${formatNumber(n)} ${n === 1 ? "code" : "codes"}`
                : "Generate codes"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

function usesEach(max: number | null): string {
  if (max === null) return "They have no limit of their own.";
  return max === 1 ? "Each can be used once." : `Each can be used ${formatNumber(max)} times.`;
}

/** Generates codes, then shows them for copying, in place of the form. */
export function GenerateCodesDialog({ promotionId, trigger }: { promotionId: string; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [generated, setGenerated] = useState<PromoCode[]>();
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setGenerated(undefined);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          {generated ? (
            <>
              <DialogTitle className="flex items-center gap-2">
                <CircleCheck className="size-4 text-emerald-600" /> {formatNumber(generated.length)}{" "}
                {generated.length === 1 ? "code" : "codes"} generated
              </DialogTitle>
              <DialogDescription>
                {usesEach(generated[0]?.max_redemptions ?? null)} They are also listed in the Codes table.
              </DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle>Generate codes</DialogTitle>
              <DialogDescription>
                Random codes, for example one per influencer follower or per printed card.
              </DialogDescription>
            </>
          )}
        </DialogHeader>
        {open &&
          (generated ? (
            <GeneratedCodes codes={generated} onDone={() => onOpenChange(false)} />
          ) : (
            <GenerateCodesForm promotionId={promotionId} onGenerated={setGenerated} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

const limitSchema = z.object({ max_redemptions: limit });

/** Sets a code's own limit; its active state is sent along unchanged. */
export function CodeLimitForm({
  promotionId,
  code,
  onDone,
}: {
  promotionId: string;
  code: PromoCode;
  onDone: () => void;
}) {
  const update = useUpdateCode(promotionId);
  const form = useForm<z.input<typeof limitSchema>, unknown, z.output<typeof limitSchema>>({
    resolver: zodResolver(limitSchema),
    defaultValues: { max_redemptions: toLimitInput(code.max_redemptions) },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(async (v) =>
        update
          .mutateAsync({ codeId: code.id, is_active: code.is_active, max_redemptions: v.max_redemptions })
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.max_redemptions}>
          <FieldLabel htmlFor="max_redemptions">Max uses</FieldLabel>
          <Input
            id="max_redemptions"
            type="number"
            min={1}
            aria-invalid={!!errors.max_redemptions}
            {...form.register("max_redemptions")}
          />
          <FieldDescription>
            Used {formatNumber(code.redemption_count)} times so far. Leave empty for no limit.
          </FieldDescription>
          <FieldError errors={[errors.max_redemptions]} />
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
