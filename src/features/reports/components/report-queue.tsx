"use client";

import { X } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useReports } from "@/features/reports/api";
import { REASON_LABELS, URGENT_REASONS } from "@/features/reports/reasons";
import { useUrlState } from "@/hooks/use-url-state";
import type { ReportStatus } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";

const TABS: { value: ReportStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "actioned", label: "Actioned" },
  { value: "dismissed", label: "Dismissed" },
];
const COLUMNS = 5;

export function ReportQueue() {
  const url = useUrlState();
  const status = (url.get("status") as ReportStatus | undefined) ?? "open";
  const userID = url.get("user_id");
  const page = url.getNumber("page", 1);
  const { data, error, isPending } = useReports({ status, user_id: userID, page, page_size: 20 });

  return (
    <>
      <PageHeader
        title="Reports"
        description="Users reporting other users or groups. Review them and act, or dismiss."
      />

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={status} onValueChange={(v) => url.set({ status: v })}>
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {userID && (
          <Button variant="outline" size="sm" onClick={() => url.set({ user_id: undefined })}>
            Only reports about one user <X />
          </Button>
        )}
      </div>

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Reported</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Reported by</TableHead>
              <TableHead>Filed</TableHead>
              <TableHead className="text-right">Open reports on them</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title={status === "open" ? "Nothing to review" : "No reports"} />
            ) : (
              data?.items.map((r) => (
                <TableRow key={r.id} className="relative">
                  <TableCell>
                    <Link href={`/reports/${r.id}`} className="font-medium after:absolute after:inset-0">
                      {r.target.name || "Deleted"}
                    </Link>
                    {r.target.type === "group" && (
                      <Badge variant="outline" className="ml-2">
                        Group
                      </Badge>
                    )}
                    {r.target.deleted && (
                      <Badge variant="outline" className="text-muted-foreground ml-2">
                        {r.target.type === "group" ? "Disbanded" : "Account deleted"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <ToneBadge tone={URGENT_REASONS.has(r.reason) ? "red" : "gray"}>
                      {REASON_LABELS[r.reason]}
                    </ToneBadge>
                    {r.from_chat && <span className="text-muted-foreground ml-2 text-xs">from chat</span>}
                    {r.from_comment && <span className="text-muted-foreground ml-2 text-xs">a comment</span>}
                    {r.event && <span className="text-muted-foreground ml-2 text-xs">in {r.event.title}</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.reporter.name}</TableCell>
                  <TableCell title={formatDateTime(r.created_at)}>{formatRelative(r.created_at)}</TableCell>
                  <TableCell className="text-right">
                    {r.open_on_target > 1 ? <Badge variant="destructive">{r.open_on_target}</Badge> : r.open_on_target}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data && (
        <Pagination
          page={data.page}
          pageSize={data.page_size}
          total={data.total}
          onPageChange={(p) => url.set({ page: p })}
        />
      )}
    </>
  );
}
