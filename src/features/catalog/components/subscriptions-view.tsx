"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import { useDeletePackage, usePackages, usePlans, useUserSubscriptions } from "@/features/catalog/api";
import { useUrlState } from "@/hooks/use-url-state";
import { formatDate, formatMoney, humanize } from "@/lib/format";

import { PackageForm } from "./package-form";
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
              <CardContent className="space-y-3 text-sm">
                <div className="space-y-1">
                  {plan.prices.length === 0 && <p className="text-muted-foreground">No prices</p>}
                  {plan.prices.map((p) => (
                    <div key={p.duration_type} className="flex justify-between">
                      <span>{humanize(p.duration_type)}</span>
                      <span className="font-medium tabular-nums">{formatMoney(p.price, p.currency)}</span>
                    </div>
                  ))}
                </div>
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

function PackagesTab() {
  const { data, error, isPending } = usePackages();
  const remove = useDeletePackage();
  return (
    <div className="space-y-4">
      <Can permission="subscriptions.manage">
        <FormDialog
          trigger={
            <Button className="w-fit">
              <Plus /> New package
            </Button>
          }
          title="New package"
        >
          {(close) => <PackageForm onDone={close} />}
        </FormDialog>
      </Can>
      {error && <ErrorState error={error} />}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Package</TableHead>
              <TableHead>Item</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={6} rows={4} />
            ) : data?.length === 0 ? (
              <TableEmpty columns={6} title="No packages" />
            ) : (
              data?.map((pkg) => (
                <TableRow key={pkg.id}>
                  <TableCell className="font-medium">{pkg.name}</TableCell>
                  <TableCell>{humanize(pkg.item_type)}</TableCell>
                  <TableCell className="text-right tabular-nums">{pkg.amount}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(pkg.price)}</TableCell>
                  <TableCell>
                    <ToneBadge tone={pkg.is_active ? "green" : "gray"}>
                      {pkg.is_active ? "On sale" : "Hidden"}
                    </ToneBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Can permission="subscriptions.manage">
                      <FormDialog
                        trigger={
                          <Button variant="ghost" size="icon" aria-label={`Edit ${pkg.name}`}>
                            <Pencil />
                          </Button>
                        }
                        title={`Edit ${pkg.name}`}
                      >
                        {(close) => <PackageForm pkg={pkg} onDone={close} />}
                      </FormDialog>
                      <ConfirmDialog
                        trigger={
                          <Button variant="ghost" size="icon" aria-label={`Delete ${pkg.name}`}>
                            <Trash2 />
                          </Button>
                        }
                        title={`Delete ${pkg.name}?`}
                        description="It disappears from the store. Items users already bought are not affected."
                        confirmLabel="Delete"
                        destructive
                        onConfirm={() => remove.mutateAsync(pkg.id)}
                      />
                    </Can>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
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
      <PageHeader title="Subscriptions" description="What the app sells, and who is subscribed." />
      <Tabs value={tab} onValueChange={(v) => url.set({ tab: v, active: undefined })}>
        <TabsList>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="packages">Boost & crush packages</TabsTrigger>
          <TabsTrigger value="subscribers">Subscribers</TabsTrigger>
        </TabsList>
        <TabsContent value="plans" className="pt-4">
          <PlansTab />
        </TabsContent>
        <TabsContent value="packages" className="pt-4">
          <PackagesTab />
        </TabsContent>
        <TabsContent value="subscribers" className="pt-4">
          <UserSubscriptionsTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
