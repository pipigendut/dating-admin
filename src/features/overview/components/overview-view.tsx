"use client";

import { BadgeCheck, Heart, MessageCircle, ShieldBan, Sparkles, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useOverview } from "@/features/overview/api";
import { formatDate, formatNumber } from "@/lib/format";

const PERIODS = [7, 30, 90] as const;
const chartConfig = { count: { label: "Sign-ups", color: "var(--chart-1)" } } satisfies ChartConfig;

function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value?: number;
  hint?: string;
  icon: typeof Users;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardDescription>{label}</CardDescription>
        <Icon className="text-muted-foreground size-4" />
      </CardHeader>
      <CardContent>
        {value === undefined ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <p className="text-2xl font-semibold tabular-nums">{formatNumber(value)}</p>
        )}
        {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function OverviewView() {
  const [days, setDays] = useState<number>(30);
  const { data, error } = useOverview(days);

  return (
    <>
      <PageHeader
        title="Overview"
        description="How the community is doing."
        actions={
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <SelectTrigger className="w-40" aria-label="Period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p} value={String(p)}>
                  Last {p} days
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {error && <ErrorState error={error} />}

      {data && data.pending_verifications > 0 && (
        <Link
          href="/verifications"
          className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm transition-colors hover:bg-amber-500/10"
        >
          <span>
            <strong>{formatNumber(data.pending_verifications)}</strong> face verification request(s) waiting for review.
          </span>
          <span className="font-medium">Review →</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Users"
          value={data?.total_users}
          hint={data && `${formatNumber(data.active_users)} active in the period`}
          icon={Users}
        />
        <Stat label="New sign-ups" value={data?.new_users} hint={`Last ${days} days`} icon={UserPlus} />
        <Stat label="Verified users" value={data?.verified_users} icon={BadgeCheck} />
        <Stat label="Active subscriptions" value={data?.active_subscriptions} icon={Sparkles} />
        <Stat
          label="Matches"
          value={data?.matches}
          hint={data && `${formatNumber(data.new_matches)} new in the period`}
          icon={Heart}
        />
        <Stat
          label="Messages"
          value={data?.messages}
          hint={data && `${formatNumber(data.new_messages)} new in the period`}
          icon={MessageCircle}
        />
        <Stat label="Banned users" value={data?.banned_users} icon={ShieldBan} />
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Face verification</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {data ? (
              <ToneBadge tone={data.verification_mode === "manual" ? "amber" : "green"}>
                {data.verification_mode === "manual" ? "Manual review" : "Automatic"}
              </ToneBadge>
            ) : (
              <Skeleton className="h-6 w-28" />
            )}
            <p className="text-muted-foreground text-xs">
              Set in{" "}
              <Link href="/configs" className="underline">
                app configs
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sign-ups per day</CardTitle>
          <CardDescription>Last {days} days</CardDescription>
        </CardHeader>
        <CardContent>
          {data ? (
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <AreaChart data={data.signups} margin={{ left: 0, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(d: string) => formatDate(d).replace(/ \d{4}$/, "")}
                  minTickGap={24}
                />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent labelFormatter={(d) => formatDate(String(d))} />} />
                <Area
                  dataKey="count"
                  type="monotone"
                  fill="var(--color-count)"
                  fillOpacity={0.2}
                  stroke="var(--color-count)"
                />
              </AreaChart>
            </ChartContainer>
          ) : (
            <Skeleton className="h-64 w-full" />
          )}
        </CardContent>
      </Card>
    </>
  );
}
