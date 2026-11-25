"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Ban, Check } from "lucide-react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Can } from "@/components/shared/can";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { ReportStatusBadge, ToneBadge, UserStatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useActOnReport, useDismissReport, useReport } from "@/features/reports/api";
import { REASON_LABELS, URGENT_REASONS } from "@/features/reports/reasons";
import type { ReportDetail, ReportMessage } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";

// ---- dismiss -----------------------------------------------------------------

function DismissForm({ id, onDone }: { id: string; onDone: () => void }) {
  const dismiss = useDismissReport(id);
  const form = useForm<{ note: string }>({ defaultValues: { note: "" } });
  const { isSubmitting } = form.formState;
  return (
    <form
      onSubmit={form.handleSubmit(async ({ note }) =>
        dismiss
          .mutateAsync(note)
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="note">Note (optional)</FieldLabel>
          <Textarea id="note" rows={3} maxLength={1000} {...form.register("note")} />
          <FieldDescription>For other moderators. The reporter is not told.</FieldDescription>
        </Field>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Dismissing…" : "Dismiss report"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

// ---- ban -----------------------------------------------------------------------

const banSchema = z.object({
  user_id: z.string().min(1, "Choose whom to ban"),
  ban_reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(500),
  note: z.string().max(1000),
});

export function BanForm({ report, onDone }: { report: ReportDetail; onDone: () => void }) {
  const act = useActOnReport(report.id);
  const isGroup = report.target.type === "group";
  const banned = (id: string) => report.members.find((m) => m.id === id)?.status === "banned";
  const form = useForm<z.infer<typeof banSchema>>({
    resolver: zodResolver(banSchema),
    defaultValues: {
      // A reported user is the one to ban; for a group the moderator picks.
      user_id: isGroup ? "" : (report.target.user_id ?? ""),
      ban_reason: REASON_LABELS[report.reason],
      note: "",
    },
  });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      onSubmit={form.handleSubmit(async (values) =>
        act
          .mutateAsync(values)
          .then(onDone)
          .catch(() => undefined),
      )}
    >
      <FieldGroup>
        {isGroup && (
          <Field data-invalid={!!errors.user_id}>
            <FieldLabel>Member to ban</FieldLabel>
            <Controller
              control={form.control}
              name="user_id"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger aria-invalid={!!errors.user_id} aria-label="Member to ban">
                    <SelectValue placeholder="Choose a member" />
                  </SelectTrigger>
                  <SelectContent>
                    {report.members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.full_name}
                        {banned(m.id) ? " (already banned)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldDescription>A group cannot be banned as a whole; ban the member responsible.</FieldDescription>
            <FieldError errors={[errors.user_id]} />
          </Field>
        )}
        <Field data-invalid={!!errors.ban_reason}>
          <FieldLabel htmlFor="ban_reason">Ban reason</FieldLabel>
          <Textarea id="ban_reason" rows={2} aria-invalid={!!errors.ban_reason} {...form.register("ban_reason")} />
          <FieldError errors={[errors.ban_reason]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="ban_note">Note (optional)</FieldLabel>
          <Textarea id="ban_note" rows={2} maxLength={1000} {...form.register("note")} />
          <FieldDescription>
            Every open report on this {isGroup ? "group" : "user"} is closed with this decision.
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button type="submit" variant="destructive" disabled={isSubmitting}>
            {isSubmitting ? "Banning…" : "Ban and close reports"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  );
}

// ---- evidence ------------------------------------------------------------------

function Bubble({ m }: { m: ReportMessage }) {
  const media = m.type === "image" || m.type === "video";
  return (
    <li className={cn("flex flex-col gap-1", m.from_reporter ? "items-end" : "items-start")}>
      <span className="text-muted-foreground text-xs">
        {m.sender_name || "Deleted user"} · {formatDateTime(m.sent_at)}
      </span>
      <div
        className={cn(
          "max-w-[80%] rounded-lg px-3 py-2 text-sm break-words whitespace-pre-wrap",
          m.from_reporter ? "bg-primary text-primary-foreground" : "bg-muted",
        )}
      >
        {media ? (
          <span className="italic opacity-80">
            [{m.type === "image" ? "Photo" : "Video"}, not kept with the report]
          </span>
        ) : m.type === "gif" ? (
          <span className="italic opacity-80">[GIF]</span>
        ) : (
          m.content
        )}
      </div>
    </li>
  );
}

// ---- page ----------------------------------------------------------------------

export function ReportReview({ id }: { id: string }) {
  const { data: r, error, isPending } = useReport(id);

  if (error) return <ErrorState error={error} />;
  if (isPending || !r) return <Skeleton className="h-96 w-full" />;

  const open = r.status === "open";
  const isGroup = r.target.type === "group";

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/reports">
          <ArrowLeft /> Reports
        </Link>
      </Button>

      <PageHeader
        title={`Report on ${r.target.name || "a deleted account"}`}
        description={`Filed ${formatDateTime(r.created_at)} by ${r.reporter.name}`}
        actions={
          open && (
            <Can permission="reports.manage">
              <FormDialog
                trigger={
                  <Button variant="outline">
                    <Check /> Dismiss
                  </Button>
                }
                title="Dismiss this report"
                description="Close it without action. Other reports on the same person stay open."
              >
                {(close) => <DismissForm id={id} onDone={close} />}
              </FormDialog>
              <Can
                permission="users.manage"
                fallback={
                  <span className="text-muted-foreground self-center text-sm">
                    Banning needs “Ban and unban users”.
                  </span>
                }
              >
                <FormDialog
                  trigger={
                    <Button variant="destructive" disabled={!r.members.length}>
                      <Ban /> Ban
                    </Button>
                  }
                  title={isGroup ? `Ban a member of ${r.target.name}` : `Ban ${r.target.name}`}
                  description="They are signed out everywhere and cannot sign in until the ban is lifted."
                >
                  {(close) => <BanForm report={r} onDone={close} />}
                </FormDialog>
              </Can>
            </Can>
          )
        }
      />

      {!open && (
        <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
          <ReportStatusBadge status={r.status} />
          {r.resolved_by ? `by ${r.resolved_by}` : null}
          {r.resolved_at && <span className="text-muted-foreground">on {formatDateTime(r.resolved_at)}</span>}
          {r.action_user && (
            <span>
              · banned{" "}
              <Link href={`/users/${r.action_user.user_id}`} className="underline">
                {r.action_user.name}
              </Link>
            </span>
          )}
          {r.resolution_note && <span className="text-muted-foreground">· “{r.resolution_note}”</span>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Report</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <ToneBadge tone={URGENT_REASONS.has(r.reason) ? "red" : "gray"}>{REASON_LABELS[r.reason]}</ToneBadge>
              <ReportStatusBadge status={r.status} />
            </div>
            <p className={cn("whitespace-pre-wrap", !r.details && "text-muted-foreground")}>
              {r.details || "No details given."}
            </p>
            {r.event && (
              <div>
                <div className="text-muted-foreground mb-1 text-xs">
                  {r.from_comment ? "A comment in the event" : "Reported inside the event"}
                </div>
                <Link href={`/events/${r.event.id}`} className="font-medium hover:underline">
                  {r.event.title}
                </Link>
              </div>
            )}
            <div>
              <div className="text-muted-foreground mb-1 text-xs">Reported by</div>
              <Link href={`/users/${r.reporter.user_id}`} className="font-medium hover:underline">
                {r.reporter.name}
              </Link>
              <div className="text-muted-foreground text-xs">
                {r.reporter_total === 1 ? "Their first report" : `Has filed ${r.reporter_total} reports`}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isGroup ? "Reported group" : "Reported user"}
              {r.target.deleted && (
                <Badge variant="outline" className="text-muted-foreground">
                  {isGroup ? "Disbanded" : "Account deleted"}
                </Badge>
              )}
              {r.open_on_target > 1 && <Badge variant="destructive">{r.open_on_target} open reports</Badge>}
            </CardTitle>
            {isGroup && (
              <CardDescription>
                {r.target.deleted
                  ? `“${r.target.name}” no longer exists. Its members when it was reported:`
                  : `“${r.target.name}” and its members.`}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {r.members.length ? (
              <ul className="divide-y">
                {r.members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/users/${m.id}`} className="flex min-w-0 items-center gap-3 hover:underline">
                      <UserAvatar name={m.full_name} src={m.photo_url} className="size-9" />
                      <span className="truncate font-medium">{m.full_name}</span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                      <UserStatusBadge status={m.status} />
                      <Button variant="link" size="sm" asChild className="px-0">
                        <Link href={`/reports?status=open&user_id=${m.id}`}>Reports →</Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">The account no longer exists.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {r.from_comment && r.evidence[0] && (
        <Card>
          <CardHeader>
            <CardTitle>Reported comment</CardTitle>
            <CardDescription>As it was when reported.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            <div className="text-muted-foreground text-xs">
              {r.evidence[0].sender_name} · {formatDateTime(r.evidence[0].sent_at)}
            </div>
            <p className="mt-1 whitespace-pre-wrap">{r.evidence[0].content}</p>
          </CardContent>
        </Card>
      )}

      {r.from_chat && (
        <Card>
          <CardHeader>
            <CardTitle>Chat evidence</CardTitle>
            <CardDescription>
              The last {r.evidence.length} messages, copied when the report was filed. Photos and videos are not copied.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {r.evidence.length ? (
              <ol className="space-y-3">
                {r.evidence.map((m, i) => (
                  <Bubble key={`${m.sent_at}-${i}`} m={m} />
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground text-sm">The chat had no messages.</p>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
