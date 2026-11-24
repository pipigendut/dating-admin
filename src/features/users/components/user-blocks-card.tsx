"use client";

import Link from "next/link";

import { ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserBlocks } from "@/features/users/api";
import { formatRelative } from "@/lib/format";

/** Above this many people blocking a user, the card flags it for review. */
const REVIEW_THRESHOLD = 3;

function Section({ title, empty, children }: { title: string; empty: boolean; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      {empty ? <p className="text-muted-foreground text-sm">Nobody</p> : <ul className="divide-y">{children}</ul>}
    </div>
  );
}

function Row({ children, when }: { children: React.ReactNode; when: string }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="min-w-0 truncate">{children}</span>
      <span className="text-muted-foreground shrink-0 text-xs">{formatRelative(when)}</span>
    </li>
  );
}

/**
 * Block activity around a user. Blocks are private between users; this is
 * for moderation, e.g. spotting someone many people block.
 */
export function UserBlocksCard({ id }: { id: string }) {
  const { data, error, isPending } = useUserBlocks(id);
  const blockers = data ? new Set(data.blocked_by.map((b) => b.user_id)).size : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Blocks
          {blockers >= REVIEW_THRESHOLD && <Badge variant="destructive">Blocked by {blockers} people</Badge>}
        </CardTitle>
        <CardDescription>Who this user blocked, and who blocked them.</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} />
        ) : isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <Section title={`Blocked by this user (${data.blocked.length})`} empty={!data.blocked.length}>
              {data.blocked.map((b) => (
                <Row key={b.entity_id} when={b.created_at}>
                  {b.user_id ? (
                    <Link href={`/users/${b.user_id}`} className="hover:underline">
                      {b.name}
                    </Link>
                  ) : (
                    <>
                      {b.name} <Badge variant="outline">Group</Badge>
                    </>
                  )}
                </Row>
              ))}
            </Section>
            <Section title={`Blocked this user (${data.blocked_by.length})`} empty={!data.blocked_by.length}>
              {data.blocked_by.map((b) => (
                <Row key={`${b.user_id}-${b.group_name ?? ""}`} when={b.created_at}>
                  <Link href={`/users/${b.user_id}`} className="hover:underline">
                    {b.name}
                  </Link>
                  {b.group_name && <span className="text-muted-foreground"> blocked the group “{b.group_name}”</span>}
                </Row>
              ))}
            </Section>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
