"use client";

import { Banknote, Calendar, Coins, Globe, Receipt, ShoppingBag, Undo2, Wallet } from "lucide-react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dailyRows, inCurrency, reportCurrencies, usePaymentsReport } from "@/features/payments/api";
import { platformLabel } from "@/features/payments/format";
import { ordersHref } from "@/features/payments/order-filters";
import {
  PRESETS,
  type Period,
  type PresetKey,
  periodRange,
  presetOf,
  presetPeriod,
  timeZones,
  utcOffset,
} from "@/features/payments/period";
import { useUrlState } from "@/hooks/use-url-state";
import type { ReportRow } from "@/lib/api/types";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/lib/format";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const chartConfig = {
  gross: { label: "Gross", color: "var(--chart-2)" },
  net: { label: "Net", color: "var(--chart-1)" },
} satisfies ChartConfig;

const compact = new Intl.NumberFormat("id-ID", { notation: "compact" });

function Tile({
  label,
  icon: Icon,
  value,
  hint,
}: {
  label: string;
  icon: typeof Coins;
  value?: string;
  hint?: string;
}) {
  return (
    <Card size="sm">
      <CardHeader className="flex flex-row items-center gap-2">
        <Icon className="text-muted-foreground size-4" />
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent>
        {value === undefined ? (
          <Skeleton className="h-7 w-28" />
        ) : (
          <p className="text-xl font-semibold tracking-tight tabular-nums">{value}</p>
        )}
        {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function Totals({ total }: { total?: ReportRow }) {
  const money = (n: number) => (total ? formatMoney(n, total.currency) : undefined);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <Tile
        label="Orders paid"
        icon={ShoppingBag}
        value={total && formatNumber(total.count)}
        hint={total && total.count > 0 ? `avg ${money(total.gross / total.count)}` : undefined}
      />
      <Tile label="Gross" icon={Banknote} value={total && money(total.gross)} hint="what users paid" />
      <Tile
        label="Fees"
        icon={Receipt}
        value={total && money(total.fee)}
        hint={total && total.gross > 0 ? `${formatPercent((total.fee / total.gross) * 100)} of gross` : undefined}
      />
      <Tile label="Net" icon={Wallet} value={total && money(total.net)} hint="gross minus fees" />
      <Tile
        label="Refunds"
        icon={Undo2}
        value={total && money(total.refunded)}
        hint={
          total &&
          `${formatNumber(total.refund_count)} ${total.refund_count === 1 ? "order" : "orders"} refunded in the period`
        }
      />
    </div>
  );
}

function ByDay({ rows, timeZone }: { rows?: ReportRow[]; timeZone: string }) {
  const currency = rows?.[0]?.currency ?? "IDR";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue by day</CardTitle>
        <CardDescription>
          Days in {timeZone}. A sale counts on the day it was paid, a refund on the day it was refunded.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows ? (
          <ChartContainer config={chartConfig} className="h-64 w-full">
            <BarChart data={rows} margin={{ left: 0, right: 8 }} barGap={2}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="key"
                tickLine={false}
                axisLine={false}
                tickFormatter={(d: string) => formatDate(`${d}T12:00:00`).replace(/ \d{4}$/, "")}
                minTickGap={24}
              />
              <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(n: number) => compact.format(n)} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => formatDate(`${payload[0]?.payload.key}T12:00:00`)}
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {chartConfig[name as keyof typeof chartConfig]?.label ?? name}
                        </span>
                        <span className="font-mono font-medium tabular-nums">
                          {formatMoney(Number(value), currency)}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Bar dataKey="gross" fill="var(--color-gross)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="net" fill="var(--color-net)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <Skeleton className="h-64 w-full" />
        )}
        <div className="text-muted-foreground mt-2 flex justify-end gap-4 text-xs">
          {Object.entries(chartConfig).map(([key, c]) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: c.color }} /> {c.label}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function Breakdown({
  title,
  head,
  rows,
  label = (r) => r.label,
}: {
  title: string;
  head: string;
  rows?: ReportRow[];
  label?: (r: ReportRow) => React.ReactNode;
}) {
  const money = (r: ReportRow, n: number) => formatMoney(n, r.currency);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{head}</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Fees</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead className="text-right">Refunds</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!rows
                ? Array.from({ length: 3 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-5 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : rows
                    .toSorted((a, b) => b.gross - a.gross || b.refunded - a.refunded)
                    .map((r) => (
                      <TableRow key={r.key}>
                        <TableCell>{label(r)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(r.count)}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(r, r.gross)}</TableCell>
                        <TableCell className="text-muted-foreground text-right tabular-nums">
                          {money(r, r.fee)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{money(r, r.net)}</TableCell>
                        <TableCell className="text-muted-foreground text-right tabular-nums">
                          {r.refund_count ? `${formatNumber(r.refund_count)} · ${money(r, r.refunded)}` : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

export function RevenueView() {
  const url = useUrlState();
  const today = new Date();
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fallback = presetPeriod("month", today);
  const from = url.get("from");
  const to = url.get("to");
  const period: Period = from && to && DAY.test(from) && DAY.test(to) && from <= to ? { from, to } : fallback;
  const zones = timeZones(browserZone);
  const tz = zones.includes(url.get("tz") ?? "") ? url.get("tz")! : browserZone;
  const preset = presetOf(period, today);

  const { data, error, isPending, isPlaceholderData } = usePaymentsReport({ ...period, tz });
  const currencies = data ? reportCurrencies(data) : [];
  const currency = currencies.includes(url.get("currency") ?? "") ? url.get("currency")! : currencies[0];
  const total = data && currency ? inCurrency(data.totals, currency)[0] : undefined;
  const pick = (rows: ReportRow[] | undefined) => (rows && currency ? inCurrency(rows, currency) : undefined);
  const empty = data && !currencies.length;
  const setPeriod = (p: Period) => url.set({ from: p.from, to: p.to });

  return (
    <>
      <PageHeader
        title="Revenue"
        description="Sales and refunds over a period, from the web and the app stores alike."
        actions={
          <Button variant="outline" asChild>
            <Link href={ordersHref(period)}>
              <Receipt /> Orders of this period
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          value={preset ?? "custom"}
          onValueChange={(key) => setPeriod(presetPeriod(key as PresetKey, today))}
          aria-label="Period"
        >
          <TabsList>
            {PRESETS.map((p) => (
              <TabsTrigger key={p.key} value={p.key}>
                {p.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-1.5" aria-label={periodRange(period)}>
          <Calendar className="text-muted-foreground size-4" />
          <Input
            type="date"
            className="w-38"
            aria-label="First day"
            value={period.from}
            max={period.to}
            onChange={(e) => e.target.value && setPeriod({ from: e.target.value, to: period.to })}
          />
          <span className="text-muted-foreground text-sm">–</span>
          <Input
            type="date"
            className="w-38"
            aria-label="Last day"
            value={period.to}
            min={period.from}
            onChange={(e) => e.target.value && setPeriod({ from: period.from, to: e.target.value })}
          />
        </div>
        <Select value={tz} onValueChange={(v) => url.set({ tz: v === browserZone ? undefined : v })}>
          <SelectTrigger className="w-60" aria-label="Time zone">
            <Globe className="text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {zones.map((z) => (
              <SelectItem key={z} value={z}>
                {z} ({utcOffset(z)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {currencies.length > 1 && (
          <Tabs value={currency} onValueChange={(c) => url.set({ currency: c })} aria-label="Currency">
            <TabsList>
              {currencies.map((c) => (
                <TabsTrigger key={c} value={c}>
                  {c}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
      </div>

      {error && <ErrorState error={error} />}

      {empty ? (
        <Card>
          <CardContent>
            <EmptyState
              title="No sales in this period"
              description={`Nothing was paid or refunded from ${periodRange(period)}. Try a longer period.`}
            />
          </CardContent>
        </Card>
      ) : (
        <div className={isPlaceholderData ? "space-y-6 opacity-60 transition-opacity" : "space-y-6"}>
          <Totals total={isPending ? undefined : total} />
          <ByDay
            rows={data && currency ? dailyRows(data.by_day, currency, period.from, period.to) : undefined}
            timeZone={tz}
          />
          <Breakdown title="By provider" head="Provider" rows={pick(data?.by_provider)} />
          <Breakdown
            title="By platform"
            head="Platform"
            rows={pick(data?.by_platform)}
            label={(r) => platformLabel(r.key)}
          />
          <Breakdown title="By method" head="Method" rows={pick(data?.by_method)} />
          <Breakdown
            title="By product"
            head="Product"
            rows={pick(data?.by_product)}
            label={(r) => (
              <>
                {r.label} <span className="text-muted-foreground font-mono text-xs">{r.key}</span>
              </>
            )}
          />
        </div>
      )}
      {currencies.length > 1 && (
        <p className="text-muted-foreground text-sm">Amounts are never added across currencies.</p>
      )}
    </>
  );
}
