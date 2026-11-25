"use client";

import { ArrowLeft, Ban, CheckCircle2, Pencil, Play, Send, Square, Trash2, UserMinus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SafeImage } from "@/components/shared/safe-image";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { EventStatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type EventAction,
  useDeleteEventComment,
  useEvent,
  useEventAction,
  useEventComments,
  useEventInvites,
  useEventParticipants,
  useEventResults,
  useRemoveParticipant,
} from "@/features/events/api";
import { textOn, themeWarnings } from "@/features/events/colors";
import type { SwipeeEvent } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";

import { EventForm } from "./event-form";
import { EventOrganizers } from "./event-organizers";

/** What an admin can do with an event in each status. */
export const ACTIONS: Record<SwipeeEvent["status"], EventAction[]> = {
  draft: ["publish", "cancel"],
  published: ["start", "cancel"],
  ongoing: ["end", "cancel"],
  ended: [],
  cancelled: [],
};

const ACTION_UI: Record<EventAction, { label: string; icon: typeof Send; confirm: string; destructive?: boolean }> = {
  publish: {
    label: "Publish",
    icon: Send,
    confirm: "It shows in the app and its organizers can start inviting people.",
  },
  start: {
    label: "Start",
    icon: Play,
    confirm: "Likes and comments open. Organizers normally start their event themselves from the app.",
  },
  end: {
    label: "End",
    icon: Square,
    confirm: "The ranking is frozen and participants are told. Everything becomes read-only. This cannot be undone.",
    destructive: true,
  },
  cancel: {
    label: "Cancel event",
    icon: Ban,
    confirm: "Nobody can join any more and nothing more happens in it. This cannot be undone.",
    destructive: true,
  },
};

function Actions({ event }: { event: SwipeeEvent }) {
  const act = useEventAction(event.id);
  const noOrganizer = !event.organizers?.length;
  return (
    <Can permission="events.manage">
      {event.status !== "cancelled" && (
        <FormDialog
          trigger={
            <Button variant="outline">
              <Pencil /> Edit
            </Button>
          }
          title="Edit event"
          className="sm:max-w-xl"
        >
          {(close) => <EventForm event={event} onDone={close} />}
        </FormDialog>
      )}
      {ACTIONS[event.status].map((action) => {
        const ui = ACTION_UI[action];
        const blocked = action === "publish" && noOrganizer;
        return (
          <ConfirmDialog
            key={action}
            trigger={
              <Button
                variant={ui.destructive ? "destructive" : "default"}
                disabled={blocked}
                title={blocked ? "Assign an organizer first" : undefined}
              >
                <ui.icon /> {ui.label}
              </Button>
            }
            title={`${ui.label}: ${event.title}?`}
            description={ui.confirm}
            confirmLabel={ui.label}
            onConfirm={() => act.mutateAsync(action)}
          />
        );
      })}
    </Can>
  );
}

function Overview({ event }: { event: SwipeeEvent }) {
  const count = event.participant_count ?? 0;
  const warnings = themeWarnings(event.primary_color, event.secondary_color);
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="whitespace-pre-wrap">
            {event.description || <span className="text-muted-foreground">No description.</span>}
          </p>
          <dl className="grid grid-cols-3 gap-2">
            <dt className="text-muted-foreground">Location</dt>
            <dd className="col-span-2">{event.location || "—"}</dd>
            <dt className="text-muted-foreground">Announced</dt>
            <dd className="col-span-2">
              {formatDateTime(event.starts_at)} – {formatDateTime(event.ends_at)}
            </dd>
            <dt className="text-muted-foreground">Participants</dt>
            <dd className="col-span-2">
              {count} of {event.quota}{" "}
              <span className="text-muted-foreground">(organizers can raise it to {event.max_quota})</span>
              <div className="bg-muted mt-1 h-2 w-full max-w-64 overflow-hidden rounded-full">
                <div
                  className="bg-primary h-full"
                  style={{ width: `${Math.min(100, (count / event.quota) * 100)}%` }}
                />
              </div>
            </dd>
            {event.published_at && (
              <>
                <dt className="text-muted-foreground">Published</dt>
                <dd className="col-span-2">{formatDateTime(event.published_at)}</dd>
              </>
            )}
            {event.started_at && (
              <>
                <dt className="text-muted-foreground">Started</dt>
                <dd className="col-span-2">{formatDateTime(event.started_at)}</dd>
              </>
            )}
            {event.ended_at && (
              <>
                <dt className="text-muted-foreground">Ended</dt>
                <dd className="col-span-2">{formatDateTime(event.ended_at)}</dd>
              </>
            )}
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>In the app</CardTitle>
          <CardDescription>The event&apos;s theme.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {event.cover && <SafeImage src={event.cover.url} alt="" className="w-full rounded-lg border object-cover" />}
          <div
            className="overflow-hidden rounded-lg border"
            style={{ background: event.secondary_color, color: textOn(event.secondary_color) }}
          >
            <div
              className="p-3 font-semibold"
              style={{ background: event.primary_color, color: textOn(event.primary_color) }}
            >
              {event.title}
            </div>
            <div className="p-3 text-xs">
              {event.primary_color} · {event.secondary_color}
            </div>
          </div>
          {warnings.map((w) => (
            <p key={w} className="text-sm text-amber-700 dark:text-amber-400">
              {w}
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Participants({ event }: { event: SwipeeEvent }) {
  const [page, setPage] = useState(1);
  const { data, error, isPending } = useEventParticipants(event.id, { page, page_size: 20 });
  const remove = useRemoveParticipant(event.id);
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Participant</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={3} />
            ) : !data?.items.length ? (
              <TableEmpty columns={3} title="Nobody has joined yet" />
            ) : (
              data.items.map((p) => (
                <TableRow key={p.entity_id}>
                  <TableCell>
                    <Link
                      href={p.user_id ? `/users/${p.user_id}` : "#"}
                      className="flex items-center gap-3 hover:underline"
                    >
                      <UserAvatar name={p.name} src={p.photo_url} className="size-8" />
                      <span className="font-medium">{p.name}</span>
                      {p.age > 0 && <span className="text-muted-foreground">{p.age}</span>}
                      {p.is_verified && <CheckCircle2 className="size-4 text-emerald-600" aria-label="Verified" />}
                    </Link>
                  </TableCell>
                  <TableCell title={formatDateTime(p.joined_at)}>{formatRelative(p.joined_at)}</TableCell>
                  <TableCell className="text-right">
                    <Can permission="events.manage">
                      <ConfirmDialog
                        trigger={
                          <Button size="sm" variant="ghost">
                            <UserMinus /> Remove
                          </Button>
                        }
                        title={`Remove ${p.name}?`}
                        description="They leave the event. Their likes no longer count. Organizers can invite them again."
                        confirmLabel="Remove"
                        onConfirm={() => remove.mutateAsync(p.entity_id)}
                      />
                    </Can>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />}
    </>
  );
}

function Invites({ event }: { event: SwipeeEvent }) {
  const [page, setPage] = useState(1);
  const { data, error, isPending } = useEventInvites(event.id, { page, page_size: 20 });
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invite</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead className="text-right">Expires</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={4} />
            ) : !data?.items.length ? (
              <TableEmpty columns={4} title="No invites yet" description="Organizers invite people from the app." />
            ) : (
              data.items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    {i.kind === "link" ? (
                      <>
                        <Badge variant="outline">Link</Badge>
                        {i.used_by && <span className="ml-2">used by {i.used_by.name}</span>}
                      </>
                    ) : (
                      <>
                        <Badge variant="outline">Direct</Badge> <span className="ml-1">{i.invitee?.name}</span>
                      </>
                    )}
                  </TableCell>
                  <TableCell>
                    <ToneBadge
                      tone={i.status === "accepted" ? "green" : i.status === "pending" && !i.expired ? "amber" : "gray"}
                    >
                      {i.status === "pending" && i.expired ? "expired" : i.status}
                    </ToneBadge>
                  </TableCell>
                  <TableCell>{formatRelative(i.created_at)}</TableCell>
                  <TableCell className="text-right">{formatDateTime(i.expires_at)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />}
    </>
  );
}

function Comments({ event }: { event: SwipeeEvent }) {
  const [page, setPage] = useState(1);
  const { data, error, isPending } = useEventComments(event.id, { page, page_size: 20 });
  const remove = useDeleteEventComment(event.id);
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Comment</TableHead>
              <TableHead>On</TableHead>
              <TableHead>When</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={4} />
            ) : !data?.items.length ? (
              <TableEmpty columns={4} title="No comments" />
            ) : (
              data.items.map((c) => (
                <TableRow key={c.id} className={c.deleted_at ? "opacity-60" : undefined}>
                  <TableCell className="max-w-md">
                    <div className="text-xs font-medium">
                      {c.author.name}
                      {c.parent_id && <span className="text-muted-foreground"> · reply</span>}
                    </div>
                    <div className={c.deleted_at ? "line-through" : undefined}>{c.body}</div>
                    {c.deleted_at && <div className="text-muted-foreground text-xs">deleted by {c.deleted_by}</div>}
                  </TableCell>
                  <TableCell>{c.target_name}&apos;s profile</TableCell>
                  <TableCell title={formatDateTime(c.created_at)}>{formatRelative(c.created_at)}</TableCell>
                  <TableCell className="text-right">
                    {!c.deleted_at && (
                      <Can permission="events.manage">
                        <ConfirmDialog
                          trigger={
                            <Button size="icon" variant="ghost" className="size-8" aria-label="Delete comment">
                              <Trash2 />
                            </Button>
                          }
                          title="Delete this comment?"
                          description="Its replies are hidden with it."
                          confirmLabel="Delete"
                          onConfirm={() => remove.mutateAsync(c.id)}
                        />
                      </Can>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />}
    </>
  );
}

function Ranking({ event }: { event: SwipeeEvent }) {
  const [page, setPage] = useState(1);
  const ended = event.status === "ended";
  const { data, error, isPending } = useEventResults(event.id, { page, page_size: 50 }, ended);
  if (!ended) {
    return <p className="text-muted-foreground text-sm">The ranking is frozen and shown here when the event ends.</p>;
  }
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Rank</TableHead>
              <TableHead>Participant</TableHead>
              <TableHead className="text-right">Likes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={3} />
            ) : !data?.items.length ? (
              <TableEmpty columns={3} title="Nobody was ranked" />
            ) : (
              data.items.map((r) => (
                <TableRow key={r.entity_id}>
                  <TableCell className="font-semibold">#{r.rank}</TableCell>
                  <TableCell>
                    <Link
                      href={r.user_id ? `/users/${r.user_id}` : "#"}
                      className="flex items-center gap-3 hover:underline"
                    >
                      <UserAvatar name={r.name} src={r.photo_url} className="size-8" />
                      {r.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right" title={`Reached ${formatDateTime(r.reached_at)}`}>
                    {r.likes}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {data && <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />}
      <p className="text-muted-foreground text-xs">
        Likes from and to participants still in the event. On a tie, whoever reached the count first ranks higher.
      </p>
    </>
  );
}

export function EventDetail({ id }: { id: string }) {
  const { data: event, error, isPending } = useEvent(id);
  if (error) return <ErrorState error={error} />;
  if (isPending || !event) return <Skeleton className="h-96 w-full" />;

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/events">
          <ArrowLeft /> Events
        </Link>
      </Button>

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {event.title} <EventStatusBadge status={event.status} />
          </span>
        }
        description={`${formatDateTime(event.starts_at)}${event.location ? ` · ${event.location}` : ""}`}
        actions={<Actions event={event} />}
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="organizers">Organizers ({event.organizers?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="participants">Participants ({event.participant_count ?? 0})</TabsTrigger>
          <TabsTrigger value="invites">Invites</TabsTrigger>
          <TabsTrigger value="comments">Comments</TabsTrigger>
          <TabsTrigger value="ranking">Ranking</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-4">
          <Overview event={event} />
        </TabsContent>
        <TabsContent value="organizers" className="mt-4">
          <EventOrganizers event={event} />
        </TabsContent>
        <TabsContent value="participants" className="mt-4 space-y-4">
          <Participants event={event} />
        </TabsContent>
        <TabsContent value="invites" className="mt-4 space-y-4">
          <Invites event={event} />
        </TabsContent>
        <TabsContent value="comments" className="mt-4 space-y-4">
          <Comments event={event} />
        </TabsContent>
        <TabsContent value="ranking" className="mt-4 space-y-4">
          <Ranking event={event} />
        </TabsContent>
      </Tabs>
    </>
  );
}
