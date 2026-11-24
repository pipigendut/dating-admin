"use client";

import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { ToneBadge, VerificationStatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOverview } from "@/features/overview/api";
import { useVerifications } from "@/features/verifications/api";
import { useUrlState } from "@/hooks/use-url-state";
import type { VerificationStatus } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";

const TABS: { value: VerificationStatus; label: string }[] = [
  { value: "pending", label: "Waiting for review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];
const COLUMNS = 5;

export function VerificationQueue() {
  const url = useUrlState();
  const status = (url.get("status") as VerificationStatus | undefined) ?? "pending";
  const page = url.getNumber("page", 1);
  const { data, error, isPending } = useVerifications({ status, page, page_size: 20 });
  // The mode banner reuses the overview query (cached and shared).
  const { data: overview } = useOverview(30);

  return (
    <>
      <PageHeader title="Face verifications" description="Selfies users submitted to get the verified badge." />

      {overview && (
        <div className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
          New requests are decided
          <ToneBadge tone={overview.verification_mode === "manual" ? "amber" : "green"}>
            {overview.verification_mode === "manual" ? "by an admin (manual)" : "automatically by the face matcher"}
          </ToneBadge>
          <span className="text-muted-foreground">
            · change <code>face_verification_mode</code> in{" "}
            <Link href="/configs" className="underline">
              app configs
            </Link>
          </span>
        </div>
      )}

      <Tabs value={status} onValueChange={(v) => url.set({ status: v })}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Decided by</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty
                columns={COLUMNS}
                title={status === "pending" ? "Nothing to review" : "No requests"}
                description={
                  status === "pending" ? "New requests appear here when verification is in manual mode." : undefined
                }
              />
            ) : (
              data?.items.map((v) => (
                <TableRow key={v.id} className="relative">
                  <TableCell>
                    <Link
                      href={`/verifications/${v.id}`}
                      className="flex items-center gap-3 after:absolute after:inset-0"
                    >
                      <UserAvatar name={v.user?.full_name ?? "?"} src={v.user?.photo_url} className="size-9" />
                      <div>
                        <div className="font-medium">{v.user?.full_name}</div>
                        <div className="text-muted-foreground text-xs">{v.user?.email}</div>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell title={formatDateTime(v.created_at)}>{formatRelative(v.created_at)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {v.mode === "auto"
                      ? `Face matcher${v.score !== undefined ? ` (${v.score.toFixed(2)})` : ""}`
                      : (v.reviewer?.name ?? "—")}
                  </TableCell>
                  <TableCell>
                    <VerificationStatusBadge status={v.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground max-w-64 truncate text-right">
                    {v.review_note || "—"}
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
