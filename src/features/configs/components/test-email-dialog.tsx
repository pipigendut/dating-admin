"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck, Send } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMe } from "@/features/auth/api";
import { useSendTestEmail } from "@/features/configs/api";
import { errorMessage } from "@/lib/api/client";

/** The provider select's value for "whichever email_provider selects". */
const SELECTED = "selected";

const schema = z.object({
  to: z.string().trim().pipe(z.email("An email address")),
  provider: z.string(),
});
type Values = z.infer<typeof schema>;

function TestEmailForm({ providers, provider }: { providers: string[]; provider: string }) {
  const { data: me } = useMe();
  const send = useSendTestEmail();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { to: me?.email ?? "", provider },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ to, provider }) => {
    await send.mutateAsync({ to, provider: provider === SELECTED ? undefined : provider }).catch(() => undefined);
  });

  return (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup>
        <Field data-invalid={!!errors.to}>
          <FieldLabel htmlFor="test-to">Send to</FieldLabel>
          <Input id="test-to" type="email" autoComplete="email" aria-invalid={!!errors.to} {...form.register("to")} />
          <FieldError errors={[errors.to]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="test-provider">Provider</FieldLabel>
          <Controller
            control={form.control}
            name="provider"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="test-provider" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECTED}>The selected provider</SelectItem>
                  {providers.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldDescription>
            A provider can be tested before switching to it. The email goes out right away, not through the queue.
          </FieldDescription>
        </Field>

        {send.isSuccess && (
          <p role="status" className="flex items-start gap-2 rounded-md bg-emerald-500/10 p-3 text-sm">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <span>
              Sent through <b>{send.data.provider}</b>.
              <span className="text-muted-foreground block">
                Message ID <code className="font-mono text-xs break-all">{send.data.message_id || "—"}</code>
              </span>
            </span>
          </p>
        )}
        {send.isError && (
          <p role="alert" className="text-destructive bg-destructive/5 flex items-start gap-2 rounded-md p-3 text-sm">
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              <b>Not sent.</b> {errorMessage(send.error)}
            </span>
          </p>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Close
            </Button>
          </DialogClose>
          <Button type="submit" disabled={isSubmitting}>
            <Send /> {isSubmitting ? "Sending…" : "Send"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

/**
 * "Send test email" next to an email provider config: `providers` are the
 * ones the server knows, `provider` the one the dialog starts on (empty for
 * the selected one).
 */
export function TestEmailDialog({ providers, provider }: { providers: string[]; provider?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Send /> Send test email
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send a test email</DialogTitle>
          <DialogDescription>
            Checks that a provider can deliver, with its credentials on this server.
          </DialogDescription>
        </DialogHeader>
        {open && <TestEmailForm providers={providers} provider={provider || SELECTED} />}
      </DialogContent>
    </Dialog>
  );
}
