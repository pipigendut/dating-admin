"use client";

import { ArrowLeft, Copy, Crown, Heart, Pause, Pencil, Play, Plus, Shuffle, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { PromotionStatusBadge, PromotionTriggerBadge, ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePermission } from "@/features/auth/api";
import {
  toInput,
  usePromotion,
  usePromotionRedemptions,
  useSavePromotion,
  useUpdateCode,
} from "@/features/promotions/api";
import { grantedLabel, itemLabel, perUserLabel, usesLabel } from "@/features/promotions/format";
import type { PromoCode, PromotionDetail as Detail } from "@/lib/api/types";
import { formatDate, formatDateTime, formatNumber, periodLabel } from "@/lib/format";

import { AddCodeForm, CodeLimitForm, GenerateCodesDialog } from "./code-forms";
import { PromotionForm } from "./promotion-form";

const CODES_PAGE = 10;
const REDEMPTIONS_PAGE = 20;

function Actions({ promotion }: { promotion: Detail }) {
  const save = useSavePromotion(promotion.is_active ? "Promotion paused" : "Promotion resumed");
  const pausing = promotion.is_active;
  return (
    <Can permission="promotions.manage">
      <FormDialog
        trigger={
          <Button variant="outline">
            <Pencil /> Edit
          </Button>
        }
        title="Edit promotion"
        className="sm:max-w-xl"
      >
        {(close) => <PromotionForm promotion={promotion} onDone={close} />}
      </FormDialog>
      <ConfirmDialog
        trigger={
          <Button>
            {pausing ? <Pause /> : <Play />} {pausing ? "Pause" : "Resume"}
          </Button>
        }
        title={`${pausing ? "Pause" : "Resume"} ${promotion.name}?`}
        description={
          pausing
            ? promotion.trigger === "code"
              ? "Its codes stop working until it is resumed. Past redemptions keep what they gave."
              : "New users get nothing from it until it is resumed."
            : "It works again within its period and limits."
        }
        confirmLabel={pausing ? "Pause" : "Resume"}
        onConfirm={() => save.mutateAsync({ id: promotion.id, ...toInput(promotion), is_active: !pausing })}
      />
    </Can>
  );
}

function Terms({ promotion }: { promotion: Detail }) {
  const { redemption_count: used, max_total: max } = promotion;
  const active = promotion.codes.filter((c) => c.is_active).length;
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Terms</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2">
          <dt className="text-muted-foreground">Period</dt>
          <dd>{periodLabel(promotion, formatDateTime)}</dd>
          <dt className="text-muted-foreground">Redemptions</dt>
          <dd>
            <span className="tabular-nums">
              {max === null ? `${formatNumber(used)} (no limit)` : `${formatNumber(used)} of ${formatNumber(max)}`}
            </span>
            {max !== null && (
              <div className="bg-muted mt-1 h-2 w-full max-w-64 overflow-hidden rounded-full">
                <div className="bg-primary h-full" style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
              </div>
            )}
          </dd>
          <dt className="text-muted-foreground">Per user</dt>
          <dd>{perUserLabel(promotion.max_per_user)}</dd>
          {promotion.trigger === "code" && (
            <>
              <dt className="text-muted-foreground">Codes</dt>
              <dd>
                {formatNumber(promotion.codes.length)} {promotion.codes.length === 1 ? "code" : "codes"} ·{" "}
                {formatNumber(active)} active
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">Created</dt>
          <dd>{formatDateTime(promotion.created_at)}</dd>
        </dl>
      </CardContent>
    </Card>
  );
}

function Rewards({ promotion }: { promotion: Detail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Rewards</CardTitle>
        <CardDescription>Given on every redemption.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2.5" aria-label="Rewards">
          {promotion.rewards.map((r) => {
            const Icon = r.kind === "subscription" ? Crown : r.item_type === "boost" ? Zap : Heart;
            return (
              <li key={r.kind === "subscription" ? "subscription" : r.item_type} className="flex items-center gap-2.5">
                <Icon className="text-muted-foreground size-4" />
                {r.kind === "subscription" ? (
                  <>
                    <span className="flex-1">{r.plan_name}</span>
                    <span className="text-muted-foreground tabular-nums">{r.days} days</span>
                  </>
                ) : (
                  <span className="flex-1">{itemLabel(r.item_type, r.amount)}</span>
                )}
              </li>
            );
          })}
        </ul>
        {promotion.rewards.some((r) => r.kind === "subscription") && (
          <p className="text-muted-foreground mt-3 text-xs">
            Days extend a running subscription; a higher plan is kept.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function CodeRow({ promotionId, code }: { promotionId: string; code: PromoCode }) {
  const canManage = usePermission("promotions.manage");
  const update = useUpdateCode(promotionId);
  const usedUp = code.max_redemptions !== null && code.redemption_count >= code.max_redemptions;

  const copy = async () => {
    await navigator.clipboard.writeText(code.code);
    toast.success(`${code.code} copied`);
  };

  return (
    <TableRow>
      <TableCell>
        <span className="font-mono font-medium">{code.code}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground ml-1 align-middle"
          aria-label={`Copy ${code.code}`}
          onClick={copy}
        >
          <Copy />
        </Button>
      </TableCell>
      <TableCell className="tabular-nums">
        {usesLabel(code.redemption_count, code.max_redemptions)}
        {usedUp && (
          <span className="ml-1.5">
            <ToneBadge tone="gray">Used up</ToneBadge>
          </span>
        )}
      </TableCell>
      <TableCell>
        <span className="inline-flex items-center gap-2">
          <Switch
            size="sm"
            checked={code.is_active}
            disabled={!canManage || update.isPending}
            aria-label={`${code.code} active`}
            onCheckedChange={(is_active) =>
              update.mutate({ codeId: code.id, is_active, max_redemptions: code.max_redemptions })
            }
          />
          <span className={code.is_active ? undefined : "text-muted-foreground"}>
            {code.is_active ? "Active" : "Inactive"}
          </span>
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground">{formatDate(code.created_at)}</TableCell>
      <TableCell className="text-right">
        <Can permission="promotions.manage">
          <FormDialog
            trigger={
              <Button variant="ghost" size="icon-sm" aria-label={`Edit limit of ${code.code}`}>
                <Pencil />
              </Button>
            }
            title={`Limit of ${code.code}`}
            className="sm:max-w-sm"
          >
            {(close) => <CodeLimitForm promotionId={promotionId} code={code} onDone={close} />}
          </FormDialog>
        </Can>
      </TableCell>
    </TableRow>
  );
}

function Codes({ promotion }: { promotion: Detail }) {
  const [page, setPage] = useState(1);
  const shown = promotion.codes.slice((page - 1) * CODES_PAGE, page * CODES_PAGE);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Codes</CardTitle>
        <CardDescription>What users type in the app. Not case-sensitive.</CardDescription>
        <Can permission="promotions.manage">
          <CardAction className="flex gap-2">
            <FormDialog
              trigger={
                <Button variant="outline">
                  <Plus /> Add code
                </Button>
              }
              title="Add a code"
              description="A code you choose, for a campaign or a partner."
              className="sm:max-w-sm"
            >
              {(close) => <AddCodeForm promotionId={promotion.id} onDone={close} />}
            </FormDialog>
            <GenerateCodesDialog
              promotionId={promotion.id}
              trigger={
                <Button variant="outline">
                  <Shuffle /> Generate codes
                </Button>
              }
            />
          </CardAction>
        </Can>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Uses</TableHead>
                <TableHead>Active</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.length === 0 ? (
                <TableEmpty columns={5} title="No codes yet" description="Add a code or generate some." />
              ) : (
                shown.map((c) => <CodeRow key={c.id} promotionId={promotion.id} code={c} />)
              )}
            </TableBody>
          </Table>
        </div>
        {promotion.codes.length > CODES_PAGE && (
          <Pagination page={page} pageSize={CODES_PAGE} total={promotion.codes.length} onPageChange={setPage} />
        )}
      </CardContent>
    </Card>
  );
}

function Redemptions({ promotion }: { promotion: Detail }) {
  const [page, setPage] = useState(1);
  const { data, error, isPending } = usePromotionRedemptions(promotion.id, { page, page_size: REDEMPTIONS_PAGE });
  const withCode = promotion.trigger === "code";
  const columns = withCode ? 4 : 3;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Redemptions</CardTitle>
        <CardDescription>
          {withCode ? "Who redeemed, with which code, and what they got." : "Who got it on sign-up, and what they got."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <ErrorState error={error} />}
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                {withCode && <TableHead>Code</TableHead>}
                <TableHead>Given</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending ? (
                <TableSkeleton columns={columns} rows={3} />
              ) : !data?.items.length ? (
                <TableEmpty columns={columns} title="Not redeemed yet" />
              ) : (
                data.items.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link href={`/users/${r.user_id}`} className="inline-flex items-center gap-2 hover:underline">
                        <UserAvatar name={r.user_name} className="size-7" />
                        <span className="font-medium">{r.user_name}</span>
                      </Link>
                    </TableCell>
                    {withCode && <TableCell className="font-mono">{r.code ?? "—"}</TableCell>}
                    <TableCell>{r.rewards.map(grantedLabel).join(" · ")}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDateTime(r.created_at)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {data && data.total > data.page_size && (
          <Pagination page={data.page} pageSize={data.page_size} total={data.total} onPageChange={setPage} />
        )}
      </CardContent>
    </Card>
  );
}

export function PromotionDetail({ id }: { id: string }) {
  const { data: promotion, error, isPending } = usePromotion(id);
  if (error) return <ErrorState error={error} />;
  if (isPending || !promotion) return <Skeleton className="h-96 w-full" />;

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/promotions">
          <ArrowLeft /> Promotions
        </Link>
      </Button>

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {promotion.name} <PromotionStatusBadge status={promotion.status} />
            <PromotionTriggerBadge trigger={promotion.trigger} />
          </span>
        }
        description={promotion.description || undefined}
        actions={<Actions promotion={promotion} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Terms promotion={promotion} />
        <Rewards promotion={promotion} />
      </div>

      {promotion.trigger === "code" && <Codes promotion={promotion} />}
      <Redemptions promotion={promotion} />
    </>
  );
}
