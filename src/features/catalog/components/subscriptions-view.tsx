"use client";

import { Pencil, Plus } from "lucide-react";
import Link from "next/link";

import { Can } from "@/components/shared/can";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePlans, useUserSubscriptions } from "@/features/catalog/api";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDate } from "@/lib/format";

import { PlanForm } from "./plan-form";

function PlansTab() {
  const { data: plans, error, isPending } = usePlans();
  return (
    <div className="space-y-4">
      <Can permission="subscriptions.manage">
        <FormDialog
          trigger={
            <Button className="w-fit">
              <Plus /> New plan
            </Button>
          }
          title="New plan"
          className="sm:max-w-2xl"
        >
          {(close) => <PlanForm onDone={close} />}
        </FormDialog>
      </Can>
      {error && <ErrorState error={error} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isPending && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)}
        {plans
          ?.toSorted((a, b) => a.rank - b.rank)
          .map((plan) => (
            <Card key={plan.id}>
              <CardHeader className="flex flex-row items-start justify-between">
                <div className="space-y-1">
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>
                    Rank {plan.rank} · {plan.features.filter((f) => f.is_active).length} active features
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <ToneBadge tone={plan.is_active ? "green" : "gray"}>{plan.is_active ? "Active" : "Hidden"}</ToneBadge>
                  <Can permission="subscriptions.manage">
                    <FormDialog
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Edit ${plan.name}`}>
                          <Pencil />
                        </Button>
                      }
                      title={`Edit ${plan.name}`}
                      className="sm:max-w-2xl"
                    >
                      {(close) => <PlanForm plan={plan} onDone={close} />}
                    </FormDialog>
                  </Can>
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                <ul className="text-muted-foreground list-inside list-disc text-xs">
                  {plan.features
                    .filter((f) => f.is_active)
                    .slice(0, 6)
                    .map((f) => (
                      <li key={f.feature_key}>
                        {f.display_title || f.feature_key}
                        {f.is_consumable && f.amount ? ` × ${f.amount}` : ""}
                      </li>
                    ))}
                </ul>
              </CardContent>
            </Card>
          ))}
      </div>
    </div>
  );
}

function UserSubscriptionsTab() {
  const url = useUrlState();
  const page = url.getNumber("page", 1);
  const activeOnly = url.get("active") !== "false";
  const { data, error, isPending } = useUserSubscriptions({ page, page_size: 20, active: activeOnly });
  return (
    <div className="space-y-4">
      <label className="flex w-fit items-center gap-2 text-sm">
        <Switch checked={activeOnly} onCheckedChange={(v) => url.set({ active: v ? undefined : "false" })} />
        Active only
      </label>
      {error && <ErrorState error={error} />}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Started</TableHead>
              <TableHead>Ends</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={4} />
            ) : data?.items.length === 0 ? (
              <TableEmpty columns={4} title="No subscriptions" />
            ) : (
              data?.items.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <Link href={`/users/${s.user_id}`} className="underline">
                      View user
                    </Link>
                  </TableCell>
                  <TableCell>{s.plan_name}</TableCell>
                  <TableCell>{formatDate(s.started_at)}</TableCell>
                  <TableCell>{formatDate(s.expired_at)}</TableCell>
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
    </div>
  );
}

export function SubscriptionsView() {
  const url = useUrlState();
  const tab = url.get("tab") ?? "plans";
  return (
    <>
      <PageHeader title="Subscriptions" description="What each plan gives, and who is subscribed." />
      <Tabs value={tab} onValueChange={(v) => url.set({ tab: v, active: undefined })}>
        <TabsList>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="subscribers">Subscribers</TabsTrigger>
        </TabsList>
        <TabsContent value="plans" className="pt-4">
          <PlansTab />
        </TabsContent>
        <TabsContent value="subscribers" className="pt-4">
          <UserSubscriptionsTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
