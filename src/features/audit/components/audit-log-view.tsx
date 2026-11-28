"use client";

import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuditLogs } from "@/features/audit/api";
import { useUrlState } from "@/hooks/use-url-state";
import type { AuditLog } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";

const ANY = "any";
const COLUMNS = 5;
const TARGET_TYPES = [
  "user",
  "verification",
  "media",
  "config",
  "plan",
  "product",
  "payment_provider",
  "payment_method",
  "announcement",
  "admin",
  "role",
];

/** Where a target can be opened in the dashboard, if anywhere. */
function targetHref(log: AuditLog): string | undefined {
  switch (log.target_type) {
    case "user":
      return `/users/${log.target_id}`;
    case "verification":
      return `/verifications/${log.target_id}`;
    default:
      return undefined;
  }
}

export function AuditLogView() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const targetType = url.get("target_type");
  const targetId = url.get("target_id");
  const { data, error, isPending } = useAuditLogs({
    page,
    page_size: 25,
    target_type: targetType,
    target_id: targetId,
  });

  return (
    <>
      <PageHeader title="Audit log" description="Every change made from this dashboard, newest first." />
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={targetType ?? ANY}
          onValueChange={(v) => url.set({ target_type: v === ANY ? undefined : v, target_id: undefined })}
        >
          <SelectTrigger className="w-48" aria-label="Target type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Everything</SelectItem>
            {TARGET_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {targetId && (
          <Button variant="outline" size="sm" onClick={() => url.set({ target_id: undefined })}>
            One {targetType} only · clear
          </Button>
        )}
      </div>
      {error && <ErrorState error={error} />}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Admin</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title="Nothing logged yet" />
            ) : (
              data?.items.map((log) => {
                const href = targetHref(log);
                return (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap">{formatDateTime(log.created_at)}</TableCell>
                    <TableCell>
                      {log.admin?.name ?? "—"}
                      <div className="text-muted-foreground text-xs">{log.ip}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {log.target_type}
                      {log.target_id && (
                        <div className="text-muted-foreground max-w-40 truncate font-mono text-xs">
                          {href ? (
                            <Link href={href} className="underline">
                              {log.target_id}
                            </Link>
                          ) : (
                            log.target_id
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {log.details && (
                        <pre className="bg-muted max-w-md overflow-x-auto rounded p-2 text-[11px]">
                          {JSON.stringify(log.details, null, 1)}
                        </pre>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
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
