"use client";

import { EllipsisVertical, Heart, Pencil, Plus, Power, Receipt, Trash2, Zap } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Can } from "@/components/shared/can";
import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePermission } from "@/features/auth/api";
import { useDeleteProduct, usePlans, useProducts, useSetProductActive } from "@/features/catalog/api";
import { ITEMS, itemLabel } from "@/features/promotions/format";
import { ApiError, errorMessage } from "@/lib/api/client";
import type { Plan, Product } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

import { ProductForm } from "./product-form";

const COLUMNS = 7;

interface Group {
  key: string;
  label: ReactNode;
  products: Product[];
}

const bySortOrder = (a: Product, b: Product) => a.sort_order - b.sort_order || a.name.localeCompare(b.name);

/** Subscription products by plan, the lowest rank first. */
function planGroups(products: Product[], plans: Plan[]): Group[] {
  const rank = new Map(plans.map((p) => [p.id, p.rank]));
  const groups = new Map<string, Product[]>();
  for (const p of products.filter((p) => p.kind === "subscription")) {
    const key = p.plan_id ?? "";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.entries()]
    .toSorted(([a], [b]) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
    .map(([key, list]) => ({
      key,
      label: (
        <>
          {list[0].plan_name ?? "No plan"}
          {rank.has(key) && <span className="font-normal"> · rank {rank.get(key)}</span>}
        </>
      ),
      products: list.toSorted(bySortOrder),
    }));
}

/** Boost and Crush packs by item. */
function itemGroups(products: Product[]): Group[] {
  return ITEMS.map((item) => ({
    key: item.value,
    label: (
      <span className="inline-flex items-center gap-1.5">
        {item.value === "boost" ? <Zap className="size-3.5" /> : <Heart className="size-3.5" />}
        {item.many}
      </span>
    ),
    products: products.filter((p) => p.kind === "consumable" && p.item_type === item.value).toSorted(bySortOrder),
  })).filter((g) => g.products.length > 0);
}

function DeleteProduct({ product }: { product: Product }) {
  const remove = useDeleteProduct();
  const switchOff = useSetProductActive();
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState(false);
  const pending = remove.isPending || switchOff.isPending;

  async function confirm(event: React.MouseEvent) {
    event.preventDefault();
    try {
      if (refused) await switchOff.mutateAsync({ product, is_active: false });
      else await remove.mutateAsync(product.id);
      setOpen(false);
    } catch (error) {
      if (!refused && error instanceof ApiError && error.status === 409) setRefused(true);
      else if (refused) setOpen(false);
      else toast.error(errorMessage(error));
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setRefused(false);
      }}
    >
      <AlertDialogTrigger asChild>
        <DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {refused ? `${product.name} cannot be deleted` : `Delete ${product.name}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {!refused
              ? "If nobody bought it, it is removed for good. The App Store and Google Play products are not touched."
              : product.is_active
                ? "It has orders, and they keep pointing at it. Switch it off instead: it disappears from the app and the orders stay as they are."
                : "It has orders, and they keep pointing at it. It is already off, so the app does not offer it."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{refused && !product.is_active ? "Close" : "Cancel"}</AlertDialogCancel>
          {!refused ? (
            <AlertDialogAction
              onClick={confirm}
              disabled={pending}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              {pending ? "Working…" : "Delete"}
            </AlertDialogAction>
          ) : (
            product.is_active && (
              <AlertDialogAction onClick={confirm} disabled={pending}>
                <Power /> {pending ? "Working…" : "Switch off"}
              </AlertDialogAction>
            )
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RowActions({ product }: { product: Product }) {
  const canManage = usePermission("subscriptions.manage");
  const canSeeOrders = usePermission("payments.view");
  if (!canManage && !canSeeOrders) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`More for ${product.name}`}>
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {canManage && (
          <FormDialog
            trigger={
              <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                <Pencil /> Edit
              </DropdownMenuItem>
            }
            title={`Edit ${product.name}`}
            description="Orders already made keep the name and price they were bought at."
            className="sm:max-w-xl"
          >
            {(close) => <ProductForm product={product} onDone={close} />}
          </FormDialog>
        )}
        {canSeeOrders && (
          <DropdownMenuItem asChild>
            <Link href={`/orders?product_id=${product.id}`}>
              <Receipt /> View orders
            </Link>
          </DropdownMenuItem>
        )}
        {canManage && <DeleteProduct product={product} />}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ActiveSwitch({ product }: { product: Product }) {
  const canManage = usePermission("subscriptions.manage");
  const setActive = useSetProductActive();
  return (
    <span className="inline-flex items-center gap-2">
      <Switch
        size="sm"
        checked={product.is_active}
        disabled={!canManage || setActive.isPending}
        aria-label={`${product.name} on sale`}
        onCheckedChange={(is_active) => setActive.mutate({ product, is_active })}
      />
      <span className={product.is_active ? undefined : "text-muted-foreground"}>
        {product.is_active ? "On sale" : "Off"}
      </span>
    </span>
  );
}

const storeId = (id: string | null) =>
  id ? <span className="font-mono text-xs">{id}</span> : <span className="text-muted-foreground">—</span>;

function ProductTable({
  groups,
  isPending,
  empty,
}: {
  groups: Group[] | undefined;
  isPending: boolean;
  empty: { title: string; description: string };
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead>Gives</TableHead>
            <TableHead className="text-right">Price</TableHead>
            <TableHead>App Store ID</TableHead>
            <TableHead>Google Play ID</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending ? (
            <TableSkeleton columns={COLUMNS} rows={3} />
          ) : !groups?.length ? (
            <TableEmpty columns={COLUMNS} {...empty} />
          ) : (
            groups.map((g) => [
              <TableRow key={g.key} className="bg-muted/50 hover:bg-muted/50">
                <TableCell colSpan={COLUMNS} className="py-1.5 text-xs font-medium">
                  {g.label}
                </TableCell>
              </TableRow>,
              ...g.products.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className={cn(!p.is_active && "opacity-60")}>
                    <div className="flex flex-col">
                      <span className="font-medium">{p.name}</span>
                      <span className="text-muted-foreground font-mono text-xs">{p.code}</span>
                    </div>
                  </TableCell>
                  <TableCell className={cn("tabular-nums", !p.is_active && "opacity-60")}>
                    {p.kind === "subscription" ? `${p.days ?? 0} days` : itemLabel(p.item_type ?? "", p.amount ?? 0)}
                  </TableCell>
                  <TableCell className={cn("text-right tabular-nums", !p.is_active && "opacity-60")}>
                    {formatMoney(p.price, p.currency)}
                  </TableCell>
                  <TableCell className={cn(!p.is_active && "opacity-60")}>{storeId(p.apple_product_id)}</TableCell>
                  <TableCell className={cn(!p.is_active && "opacity-60")}>{storeId(p.google_product_id)}</TableCell>
                  <TableCell>
                    <ActiveSwitch product={p} />
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions product={p} />
                  </TableCell>
                </TableRow>
              )),
            ])
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export function ProductsView() {
  const products = useProducts();
  const plans = usePlans();
  const list = products.data;
  const nextSortOrder = list?.length ? Math.max(...list.map((p) => p.sort_order)) + 10 : 10;

  return (
    <>
      <PageHeader
        title="Products"
        description="What the app sells: subscription periods of a plan, and packs of Boosts and Crushes."
        actions={
          <Can permission="subscriptions.manage">
            <FormDialog
              trigger={
                <Button>
                  <Plus /> New product
                </Button>
              }
              title="New product"
              className="sm:max-w-xl"
            >
              {(close) => <ProductForm sortOrder={nextSortOrder} onDone={close} />}
            </FormDialog>
          </Can>
        }
      />

      {(products.error || plans.error) && <ErrorState error={products.error ?? plans.error} />}

      <Card>
        <CardHeader>
          <CardTitle>Subscriptions</CardTitle>
          <CardDescription>
            Grouped by plan. What each plan gives is set under{" "}
            <Link href="/subscriptions" className="underline">
              Subscriptions → Plans
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProductTable
            groups={list && plans.data ? planGroups(list, plans.data) : undefined}
            isPending={products.isPending || plans.isPending}
            empty={{ title: "No subscription products", description: "Sell days of a plan with New product." }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Boosts &amp; Crushes</CardTitle>
          <CardDescription>Packs bought once; the items are added to the user&apos;s balance.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProductTable
            groups={list ? itemGroups(list) : undefined}
            isPending={products.isPending}
            empty={{ title: "No packs", description: "Sell Boosts or Crushes with New product." }}
          />
        </CardContent>
      </Card>

      <p className="text-muted-foreground -mt-2 text-sm">
        Off products are hidden from the app; people who bought one keep what they bought. A product nobody bought can
        be deleted.
      </p>
    </>
  );
}
