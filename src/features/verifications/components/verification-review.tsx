"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Check, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { SafeImage } from "@/components/shared/safe-image";
import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { VerificationStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  useApproveVerification,
  useDeleteVerificationSelfie,
  useRejectVerification,
  useVerification,
} from "@/features/verifications/api";
import { formatDateTime } from "@/lib/format";

/** Reasons reviewers give most often; one click fills the note. */
const COMMON_REASONS = [
  "Your face is not clearly visible in the selfie.",
  "The selfie does not match your profile photos.",
  "Your main profile photo does not show your face.",
];

const rejectSchema = z.object({ note: z.string().trim().min(5, "Tell the user why (at least 5 characters)") });

function RejectForm({ id, onDone }: { id: string; onDone: () => void }) {
  const reject = useRejectVerification(id);
  const form = useForm<z.infer<typeof rejectSchema>>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { note: "" },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit(async ({ note }) =>
        reject
          .mutateAsync(note)
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field data-invalid={!!errors.note}>
          <FieldLabel htmlFor="note">Reason shown to the user</FieldLabel>
          <Textarea id="note" rows={3} aria-invalid={!!errors.note} {...form.register("note")} />
          <FieldDescription>
            <span className="flex flex-wrap gap-1">
              {COMMON_REASONS.map((r) => (
                <Button
                  key={r}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => form.setValue("note", r, { shouldValidate: true })}
                >
                  {r}
                </Button>
              ))}
            </span>
          </FieldDescription>
          <FieldError errors={[errors.note]} />
        </Field>
        <DialogFooter>
          <Button type="submit" variant="destructive" disabled={isSubmitting}>
            {isSubmitting ? "Rejecting…" : "Reject"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

function Photo({
  src,
  label,
  primary,
  missing = "Unavailable",
}: {
  src?: string;
  label: string;
  primary?: boolean;
  missing?: string;
}) {
  return (
    <figure className="space-y-2">
      <div className="bg-muted relative overflow-hidden rounded-lg border">
        {src ? (
          <SafeImage src={src} alt={label} className="aspect-[3/4] w-full object-cover" />
        ) : (
          <div className="text-muted-foreground flex aspect-[3/4] items-center justify-center p-4 text-center text-sm">
            {missing}
          </div>
        )}
        {primary && <Badge className="absolute top-2 left-2">Main</Badge>}
      </div>
      <figcaption className="text-muted-foreground text-center text-xs">{label}</figcaption>
    </figure>
  );
}

export function VerificationReview({ id }: { id: string }) {
  const { data: v, error, isPending } = useVerification(id);
  const approve = useApproveVerification(id);
  const deleteSelfie = useDeleteVerificationSelfie(id);

  if (error) return <ErrorState error={error} />;
  if (isPending || !v) return <Skeleton className="h-96 w-full" />;

  const isPendingReview = v.status === "pending";

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/verifications">
          <ArrowLeft /> Verifications
        </Link>
      </Button>

      <PageHeader
        title={`Verify ${v.user?.full_name ?? "user"}`}
        description={`Submitted ${formatDateTime(v.created_at)}`}
        actions={
          isPendingReview && (
            <Can permission="verifications.review">
              <FormDialog
                trigger={
                  <Button variant="destructive">
                    <X /> Reject
                  </Button>
                }
                title="Reject this verification"
                description="The user sees your reason and can submit a new selfie."
              >
                {(close) => <RejectForm id={id} onDone={close} />}
              </FormDialog>
              <ConfirmDialog
                trigger={
                  <Button>
                    <Check /> Approve
                  </Button>
                }
                title="Approve this verification?"
                description={`${v.user?.full_name} gets the verified badge.`}
                confirmLabel="Approve"
                onConfirm={() => approve.mutateAsync(undefined)}
              />
            </Can>
          )
        }
      />

      {!isPendingReview && (
        <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
          <VerificationStatusBadge status={v.status} />
          {v.mode === "auto" ? "by the face matcher" : `by ${v.reviewer?.name ?? "an admin"}`}
          {v.reviewed_at && <span className="text-muted-foreground">on {formatDateTime(v.reviewed_at)}</span>}
          {v.review_note && <span className="text-muted-foreground">· “{v.review_note}”</span>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Selfie</CardTitle>
            <CardDescription>
              {v.selfie_deleted_at
                ? `Deleted by ${v.selfie_deleted_by?.name ?? "an admin"} on ${formatDateTime(v.selfie_deleted_at)}.`
                : "Taken in the app for this request."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Photo
              src={v.selfie?.url}
              label="Live selfie"
              missing={v.selfie_deleted_at ? "Selfie deleted" : "Unavailable"}
            />
            {!isPendingReview && !v.selfie_deleted_at && (
              <Can permission="verifications.review">
                <ConfirmDialog
                  trigger={
                    <Button variant="outline" className="w-full">
                      <Trash2 /> Delete selfie
                    </Button>
                  }
                  title="Delete this selfie?"
                  description="A selfie is biometric data. It is removed for good; the decision and its history stay."
                  confirmLabel="Delete selfie"
                  destructive
                  onConfirm={() => deleteSelfie.mutateAsync(undefined)}
                />
              </Can>
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Profile photos</CardTitle>
            <CardDescription>Is the selfie the same person as in these photos?</CardDescription>
          </CardHeader>
          <CardContent>
            {v.profile_photos?.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {v.profile_photos.map((p, i) => (
                  <Photo key={p.id} src={p.media.url} label={`Photo ${i + 1}`} primary={p.is_main} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">The user has no profile photos.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {v.user && (
        <Button variant="link" asChild className="w-fit px-0">
          <Link href={`/users/${v.user.id}`}>Open the user&apos;s profile →</Link>
        </Button>
      )}
    </>
  );
}
