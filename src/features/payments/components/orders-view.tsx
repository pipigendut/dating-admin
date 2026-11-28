"use client";

import { Download, Search, User, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePermission } from "@/features/auth/api";
import { useProducts } from "@/features/catalog/api";
import { useExportOrders, useOrders, usePaymentMethods, usePaymentProviders } from "@/features/payments/api";
import { PLATFORMS, platformLabel, shortDateTime, shortId } from "@/features/payments/format";
import {
  ORDER_STATUSES,
  type OrderSearch,
  SEARCH_KEYS,
  hasFilters,
  readSearch,
  toOrderFilters,
} from "@/features/payments/order-filters";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useUrlState } from "@/hooks/use-url-state";
import type { Order, PaymentMethod, PaymentProvider } from "@/lib/api/types";
import { formatMoney, humanize } from "@/lib/format";

const COLUMNS = 8;
const ANY = "any";

function FilterSelect({
  label,
  any,
  value,
  options,
  onChange,
}: {
  label: string;
  any: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  onChange: (value: string | undefined) => void;
}) {
  return (
    <Select value={value ?? ANY} onValueChange={(v) => onChange(v === ANY ? undefined : v)}>
      <SelectTrigger className="w-40" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{any}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Products are a subscriptions.view list; admins without it filter by the other fields only. */
function ProductFilter({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  const { data } = useProducts();
  return (
    <FilterSelect
      label="Product"
      any="Any product"
      value={value}
      options={(data ?? [])
        .toSorted((a, b) => a.sort_order - b.sort_order)
        .map((p) => ({ value: p.id, label: p.name }))}
      onChange={onChange}
    />
  );
}

/** Order codes as names: "qris" → "QRIS", "midtrans" → "Midtrans". */
function namesByCode(list: (PaymentMethod | PaymentProvider)[] | undefined): Map<string, string> {
  return new Map((list ?? []).map((x) => [x.code, x.name]));
}

function OrderRow({
  order,
  methods,
  providers,
}: {
  order: Order;
  methods: Map<string, string>;
  providers: Map<string, string>;
}) {
  return (
    <TableRow>
      <TableCell>
        <Link href={`/orders/${order.id}`} className="font-mono text-xs font-medium hover:underline">
          {order.number}
        </Link>
      </TableCell>
      <TableCell>
        <div className="flex flex-col">
          <Link href={`/users/${order.user_id}`} className="font-medium hover:underline">
            {order.user_name}
          </Link>
          <span className="text-muted-foreground text-xs">{order.user_email ?? shortId(order.user_id)}</span>
        </div>
      </TableCell>
      <TableCell>{order.product.name}</TableCell>
      <TableCell className="text-right tabular-nums">{formatMoney(order.amount, order.currency)}</TableCell>
      <TableCell>
        <div className="flex flex-col">
          <span>{methods.get(order.method) ?? order.method}</span>
          <span className="text-muted-foreground text-xs">{providers.get(order.provider) ?? order.provider}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant="outline">{platformLabel(order.platform)}</Badge>
      </TableCell>
      <TableCell>
        <OrderStatusBadge status={order.status} />
      </TableCell>
      <TableCell>
        <div className="flex flex-col text-sm tabular-nums">
          <span>{shortDateTime(order.created_at)}</span>
          <span className="text-muted-foreground text-xs">
            {order.paid_at ? `Paid ${shortDateTime(order.paid_at)}` : "—"}
          </span>
        </div>
      </TableCell>
    </TableRow>
  );
}

export function OrdersView() {
  const url = useUrlState();
  const search = readSearch(url.get);
  const page = url.getNumber("page", 1);
  const filters = toOrderFilters(search, page);
  const { data, error, isPending } = useOrders(filters);
  const methods = usePaymentMethods();
  const providers = usePaymentProviders();
  const exportCsv = useExportOrders();
  const canSeeProducts = usePermission("subscriptions.view");

  // The number box updates the URL once typing pauses.
  const [number, setNumber] = useState(search.number ?? "");
  const debouncedNumber = useDebouncedValue(number);
  useEffect(() => {
    if ((url.get("number") ?? "") !== debouncedNumber.trim()) url.set({ number: debouncedNumber.trim() });
  }, [debouncedNumber, url]);

  const set = (key: keyof OrderSearch) => (value: string | undefined) => url.set({ [key]: value });
  const clear = () => {
    setNumber("");
    url.set(Object.fromEntries(SEARCH_KEYS.map((k) => [k, undefined])));
  };
  const filtered = hasFilters(search);
  const methodNames = namesByCode(methods.data);
  const providerNames = namesByCode(providers.data);
  const userName = search.user_id && data?.items.find((o) => o.user_id === search.user_id)?.user_name;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every purchase, from the web and the app stores. Newest first."
        actions={
          <Button variant="outline" disabled={exportCsv.isPending} onClick={() => exportCsv.mutate(filters)}>
            <Download /> {exportCsv.isPending ? "Exporting…" : "Export CSV"}
          </Button>
        }
      />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <Input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="Order number"
              className="pl-8 font-mono"
              aria-label="Order number"
            />
          </div>
          <FilterSelect
            label="Status"
            any="Any status"
            value={search.status}
            options={ORDER_STATUSES.map((s) => ({ value: s, label: humanize(s) }))}
            onChange={set("status")}
          />
          {canSeeProducts && <ProductFilter value={search.product_id} onChange={set("product_id")} />}
          <FilterSelect
            label="Method"
            any="Any method"
            value={search.method_id}
            options={(methods.data ?? []).map((m) => ({ value: m.id, label: m.name }))}
            onChange={set("method_id")}
          />
          <FilterSelect
            label="Provider"
            any="Any provider"
            value={search.provider_id}
            options={(providers.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
            onChange={set("provider_id")}
          />
          <FilterSelect
            label="Platform"
            any="Any platform"
            value={search.platform}
            options={PLATFORMS}
            onChange={set("platform")}
          />
          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              className="w-38"
              aria-label="Created from"
              value={search.from ?? ""}
              max={search.to}
              onChange={(e) => url.set({ from: e.target.value })}
            />
            <span className="text-muted-foreground text-sm">–</span>
            <Input
              type="date"
              className="w-38"
              aria-label="Created to"
              value={search.to ?? ""}
              min={search.from}
              onChange={(e) => url.set({ to: e.target.value })}
            />
          </div>
        </div>
        <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm">
          {search.user_id && (
            <Badge variant="secondary" className="h-7 gap-1.5 pr-1 pl-2.5">
              <User />
              User: {userName ?? shortId(search.user_id)}
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label="Clear user filter"
                onClick={() => url.set({ user_id: undefined })}
              >
                <X />
              </Button>
            </Badge>
          )}
          <span className="text-muted-foreground">Dates are in your time zone ({timeZone}).</span>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={clear}>
              <X /> Clear filters
            </Button>
          )}
        </div>
      </div>

      {error && <ErrorState error={error} />}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>User</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Platform</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created / paid</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeleton columns={COLUMNS} />
            ) : !data?.items.length ? (
              <TableEmpty
                columns={COLUMNS}
                title={filtered ? "No orders match" : "No orders yet"}
                description={
                  filtered ? "Try other filters, or clear them." : "Purchases from the web and the stores show up here."
                }
              />
            ) : (
              data.items.map((o) => <OrderRow key={o.id} order={o} methods={methodNames} providers={providerNames} />)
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
      <p className="text-muted-foreground text-sm">
        Export CSV downloads every order matching the filters, not only this page.
      </p>
    </>
  );
}
