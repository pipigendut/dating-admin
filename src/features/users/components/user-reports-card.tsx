"use client";

import Link from "next/link";

import { ErrorState } from "@/components/shared/states";
import { ReportStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useReports } from "@/features/reports/api";
import { REASON_LABELS } from "@/features/reports/reasons";
import { formatRelative } from "@/lib/format";

const SHOWN = 5;

/** Reports other users filed about this user, directly or on a group they are in. */
export function UserReportsCard({ id }: { id: string }) {
  const all = useReports({ user_id: id, page: 1, page_size: SHOWN });
  const open = useReports({ user_id: id, status: "open", page: 1, page_size: 1 });
  const openCount = open.data?.total ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Reports
          {openCount > 0 && <Badge variant="destructive">{openCount} open</Badge>}
        </CardTitle>
        <CardDescription>What other users reported about this user, or about a group they are in.</CardDescription>
      </CardHeader>
      <CardContent>
        {all.error ? (
          <ErrorState error={all.error} />
        ) : all.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : !all.data.items.length ? (
          <p className="text-muted-foreground text-sm">No reports</p>
        ) : (
          <>
            <ul className="divide-y">
              {all.data.items.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={`/reports/${r.id}`} className="min-w-0 truncate hover:underline">
                    {REASON_LABELS[r.reason]}
                    {r.target.type === "group" && (
                      <span className="text-muted-foreground"> · on the group “{r.target.name}”</span>
                    )}
                    <span className="text-muted-foreground"> · by {r.reporter.name}</span>
                  </Link>
                  <span className="flex shrink-0 items-center gap-2">
                    <ReportStatusBadge status={r.status} />
                    <span className="text-muted-foreground text-xs">{formatRelative(r.created_at)}</span>
                  </span>
                </li>
              ))}
            </ul>
            {all.data.total > SHOWN && (
              <Button variant="link" asChild className="mt-2 px-0">
                <Link href={`/reports?status=open&user_id=${id}`}>Open in Reports →</Link>
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
