"use client";

import { Plus } from "lucide-react";
import Link from "next/link";

import { Can } from "@/components/shared/can";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { PromotionStatusBadge, PromotionTriggerBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePromotions } from "@/features/promotions/api";
import { usesLabel } from "@/features/promotions/format";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDate, formatNumber, periodLabel } from "@/lib/format";

import { PromotionForm } from "./promotion-form";

const COLUMNS = 7;

export function PromotionsView() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const { data, error, isPending } = usePromotions({ page, page_size: 20 });

  return (
    <>
      <PageHeader
        title="Promotions"
        description="Codes users type in the app, and gifts given on sign-up."
        actions={
          <Can permission="promotions.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New promotion
                </Button>
              }
              title="New promotion"
              description="Add its codes after creating it."
              className="sm:max-w-xl"
            >
              {(close) => <PromotionForm onDone={close} />}
            </FormDialog>
          </Can>
        }
      />

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Trigger</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Redemptions</TableHead>
              <TableHead>Codes</TableHead>
              <TableHead>Period</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={COLUMNS} title="No promotions" />
            ) : (
              data?.items.map((p) => (
                <TableRow key={p.id} className="relative">
                  <TableCell>
                    <Link href={`/promotions/${p.id}`} className="font-medium after:absolute after:inset-0">
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <PromotionTriggerBadge trigger={p.trigger} />
                  </TableCell>
                  <TableCell>
                    <PromotionStatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="tabular-nums">{usesLabel(p.redemption_count, p.max_total)}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {p.trigger === "code" ? formatNumber(p.code_count) : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{periodLabel(p)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(p.created_at)}</TableCell>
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
