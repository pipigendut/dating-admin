"use client";

import { RotateCcw, Save, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { ErrorState, TableSkeleton } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RATE_LIMITS_KEY, useRateLimits, useUpdateConfig } from "@/features/configs/api";
import type { RateLimit, RateLimitOverrides } from "@/lib/api/types";

/** Windows offered in the picker, in seconds. */
const WINDOWS = [10, 30, 60, 5 * 60, 15 * 60, 60 * 60, 6 * 60 * 60, 24 * 60 * 60];

/** 60 → "1 min", 3600 → "1 hour". */
export function formatWindow(seconds: number): string {
  const units: [number, string, string][] = [
    [86400, "day", "days"],
    [3600, "hour", "hours"],
    [60, "min", "min"],
  ];
  for (const [size, one, many] of units) {
    if (seconds >= size && seconds % size === 0) {
      const n = seconds / size;
      return `${n} ${n === 1 ? one : many}`;
    }
  }
  return `${seconds} s`;
}

type Draft = Record<string, { max: string; window: number }>;

function draftOf(limits: RateLimit[]): Draft {
  return Object.fromEntries(limits.map((l) => [l.scope, { max: String(l.max), window: l.window_seconds }]));
}

/**
 * The overrides to save: only the limits that differ from their default.
 * Returns an error message instead when a value is not valid.
 */
export function overridesOf(limits: RateLimit[], draft: Draft): RateLimitOverrides | string {
  const out: RateLimitOverrides = {};
  for (const l of limits) {
    const d = draft[l.scope];
    const max = Number(d.max);
    if (!Number.isInteger(max) || max < 1 || max > 1_000_000) {
      return `${l.scope}: the maximum must be a whole number from 1 to 1,000,000`;
    }
    if (max === l.default_max && d.window === l.default_window_seconds) continue;
    out[l.scope] = d.window === l.default_window_seconds ? { max } : { max, window_seconds: d.window };
  }
  return out;
}

function RateLimitsEditor({ limits, editable }: { limits: RateLimit[]; editable: boolean }) {
  const update = useUpdateConfig();
  const [draft, setDraft] = useState<Draft>(() => draftOf(limits));
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string>();

  const initial = useMemo(() => draftOf(limits), [limits]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const shown = limits.filter((l) => l.scope.includes(query.trim().toLowerCase()));
  const changedCount = limits.filter(
    (l) => Number(draft[l.scope].max) !== l.default_max || draft[l.scope].window !== l.default_window_seconds,
  ).length;

  const set = (scope: string, patch: Partial<Draft[string]>) => {
    setError(undefined);
    setDraft((d) => ({ ...d, [scope]: { ...d[scope], ...patch } }));
  };

  function save() {
    const overrides = overridesOf(limits, draft);
    if (typeof overrides === "string") {
      setError(overrides);
      return;
    }
    update.mutate({ key: RATE_LIMITS_KEY, value: overrides });
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
          <Input
            className="pl-8"
            placeholder="Find a limit, e.g. chat"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Find a limit"
          />
        </div>
        <span className="text-muted-foreground text-sm">
          {changedCount === 0 ? "All limits use their defaults" : `${changedCount} changed from the default`}
        </span>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Limit</TableHead>
              <TableHead>Default</TableHead>
              <TableHead>Maximum</TableHead>
              <TableHead>Per</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((l) => {
              const d = draft[l.scope];
              const changed = Number(d.max) !== l.default_max || d.window !== l.default_window_seconds;
              const windows = WINDOWS.includes(d.window) ? WINDOWS : [...WINDOWS, d.window].sort((a, b) => a - b);
              return (
                <TableRow key={l.scope}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="text-sm font-medium">{l.scope}</code>
                      {changed && <ToneBadge tone="amber">changed</ToneBadge>}
                    </div>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {l.per === "ip" ? "Per address (no sign-in)" : "Per user"}
                    </p>
                  </TableCell>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {l.default_max} / {formatWindow(l.default_window_seconds)}
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min={1}
                      className="w-28"
                      value={d.max}
                      onChange={(e) => set(l.scope, { max: e.target.value })}
                      disabled={!editable}
                      aria-label={`${l.scope} maximum`}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      value={String(d.window)}
                      onValueChange={(v) => set(l.scope, { window: Number(v) })}
                      disabled={!editable}
                    >
                      <SelectTrigger className="w-28" aria-label={`${l.scope} window`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {windows.map((w) => (
                          <SelectItem key={w} value={String(w)}>
                            {formatWindow(w)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {editable && changed && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={`Use the default for ${l.scope}`}
                        title="Use the default"
                        onClick={() => set(l.scope, { max: String(l.default_max), window: l.default_window_seconds })}
                      >
                        <RotateCcw />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground py-6 text-center">
                  No limit matches “{query}”.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      {editable && (
        <div className="flex items-center justify-end gap-2">
          {dirty && (
            <Button variant="ghost" onClick={() => setDraft(initial)} disabled={update.isPending}>
              Discard
            </Button>
          )}
          <Button onClick={save} disabled={!dirty || update.isPending}>
            <Save /> {update.isPending ? "Saving…" : "Save rate limits"}
          </Button>
        </div>
      )}
    </>
  );
}

/** Every rate limit of the app, with its default; an admin can change them. */
export function RateLimitsCard({ editable }: { editable: boolean }) {
  const { data, error, isPending } = useRateLimits();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rate limits</CardTitle>
        <CardDescription>
          How many requests one user (or one address, where there is no sign-in) may make in a time window. Over the
          limit, the app shows “please slow down”. Changes apply within seconds, on every server.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <ErrorState error={error} />
        ) : isPending ? (
          <Table>
            <TableBody>
              <TableSkeleton columns={5} rows={6} />
            </TableBody>
          </Table>
        ) : (
          // Keyed by the values so a save or a reset starts a fresh draft.
          <RateLimitsEditor key={JSON.stringify(data)} limits={data} editable={editable} />
        )}
      </CardContent>
    </Card>
  );
}
