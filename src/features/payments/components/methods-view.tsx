"use client";

import { Check, ChevronDown, CircleAlert, Info, Pencil } from "lucide-react";
import { useState } from "react";

import { FormDialog } from "@/components/shared/form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState, TableEmpty, TableSkeleton } from "@/components/shared/states";
import { ToneBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePermission } from "@/features/auth/api";
import {
  usePaymentMethods,
  usePaymentProviders,
  useSetPaymentMethod,
  useSetPaymentProvider,
} from "@/features/payments/api";
import { feeLabel } from "@/features/payments/fee";
import { METHOD_GROUPS, platformLabel } from "@/features/payments/format";
import type { MethodSupport, PaymentMethod, PaymentProvider } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import { FeeForm } from "./fee-form";
import { MethodCell } from "./method-icon";

const COLUMNS = 6;

const supportOf = (m: PaymentMethod): MethodSupport | undefined =>
  m.supports.find((s) => s.provider_id === m.provider_id);

/** Why a method cannot be switched on with its provider, or undefined when it can. */
export function cannotSwitchOn(m: PaymentMethod): { short: string; long: string } | undefined {
  const s = supportOf(m);
  if (!s) return { short: "No provider", long: "Pick a provider first." };
  if (!s.configured)
    return {
      short: "Provider not configured",
      long: `${s.provider_name} is not configured on the server. Set its credentials first.`,
    };
  if (!s.provider_active)
    return { short: "Provider off", long: `${s.provider_name} is switched off. Switch it on under Providers first.` };
}

// ---- providers ----------------------------------------------------------------------

function InUseDialog({
  provider,
  methods,
  onClose,
}: {
  provider: PaymentProvider;
  methods: PaymentMethod[];
  onClose: () => void;
}) {
  const names = methods.map((m) => m.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{provider.name} is still in use</DialogTitle>
          <DialogDescription>
            {formatNumber(provider.active_methods)} active{" "}
            {provider.active_methods === 1 ? "method uses" : "methods use"} it{list ? `: ${list}` : ""}. Switch them to
            another provider or off first.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProviderCard({ provider, methods }: { provider: PaymentProvider; methods: PaymentMethod[] }) {
  const canManage = usePermission("payments.manage");
  const setProvider = useSetPaymentProvider();
  const [inUse, setInUse] = useState(false);

  function toggle(is_active: boolean) {
    // The API refuses (409) to switch off a provider that active methods use; say which before asking.
    if (!is_active && provider.active_methods > 0) setInUse(true);
    else setProvider.mutate({ id: provider.id, is_active });
  }

  const toggleSwitch = (
    <Switch
      checked={provider.is_active}
      disabled={!canManage || setProvider.isPending || (!provider.configured && !provider.is_active)}
      aria-label={`${provider.name} switched on`}
      onCheckedChange={toggle}
    />
  );

  return (
    <Card size="sm" aria-label={provider.name}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {provider.name}
          <Badge variant="outline">{provider.kind === "gateway" ? "Gateway" : "Store"}</Badge>
        </CardTitle>
        <CardAction>
          {provider.configured ? (
            toggleSwitch
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0}>{toggleSwitch}</span>
              </TooltipTrigger>
              <TooltipContent>Its credentials are not set on the server.</TooltipContent>
            </Tooltip>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <ToneBadge tone={provider.configured ? "green" : "amber"}>
            {provider.configured ? "Configured" : "Not configured"}
          </ToneBadge>
          <span className="text-muted-foreground">
            {provider.is_active ? "Switched on" : "Switched off"} ·{" "}
            {provider.active_methods
              ? `${formatNumber(provider.active_methods)} active ${provider.active_methods === 1 ? "method" : "methods"}`
              : "no active methods"}
          </span>
        </div>
        {provider.configured ? (
          <p className="text-muted-foreground">
            {provider.kind === "gateway"
              ? "Web payments. Switch its methods to another provider or off before switching it off."
              : "App Store and Google Play purchases, renewals and refunds."}
          </p>
        ) : (
          <p className="flex gap-2 rounded-md bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-300">
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            Its credentials are not set on the server. Until they are, it cannot be switched on.
          </p>
        )}
      </CardContent>
      {inUse && (
        <InUseDialog
          provider={provider}
          methods={methods.filter((m) => m.is_active && m.provider_id === provider.id)}
          onClose={() => setInUse(false)}
        />
      )}
    </Card>
  );
}

function Providers({ methods }: { methods: PaymentMethod[] }) {
  const { data, error, isPending } = usePaymentProviders();
  return (
    <section aria-labelledby="providers" className="space-y-3">
      <h2 id="providers" className="text-lg font-semibold">
        Providers
      </h2>
      {error && <ErrorState error={error} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isPending && Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-40" />)}
        {data?.map((p) => (
          <ProviderCard key={p.id} provider={p} methods={methods} />
        ))}
        {data && (
          <div className="text-muted-foreground flex gap-2 rounded-xl border border-dashed p-4 text-sm">
            <Info className="mt-0.5 size-4 shrink-0" />
            Adding a provider is a server change: an adapter and its credentials. It then shows up here and in the
            provider list of the methods it supports.
          </div>
        )}
      </div>
    </section>
  );
}

// ---- methods ------------------------------------------------------------------------

function supportLine(s: MethodSupport): string {
  if (!s.configured) return "Not configured on the server";
  return `${s.provider_active ? "Active" : "Switched off"} · channel ${s.provider_channel} · ${feeLabel(s.fee_flat, s.fee_percent)}`;
}

function ProviderPicker({ method, onRefused }: { method: PaymentMethod; onRefused: (message?: string) => void }) {
  const canManage = usePermission("payments.manage");
  const setMethod = useSetPaymentMethod();
  const current = supportOf(method);
  const label = (
    <>
      {current?.provider_name ?? <span className="text-muted-foreground">Pick a provider</span>}
      {current && !current.configured && <ToneBadge tone="amber">Not configured</ToneBadge>}
    </>
  );
  if (!canManage) return <span className="inline-flex items-center gap-2">{label}</span>;

  function pick(s: MethodSupport) {
    if (s.provider_id === method.provider_id) return;
    // An active method needs an active provider (the API refuses with 409); nothing is sent.
    if (method.is_active && !s.provider_active) {
      onRefused(
        `${s.provider_name} is switched off. Switch it on under Providers${current ? `, or keep ${current.provider_name}` : ""}. Nothing was changed.`,
      );
      return;
    }
    onRefused(undefined);
    setMethod.mutate({ id: method.id, provider_id: s.provider_id, is_active: method.is_active });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={setMethod.isPending} aria-label={`Provider of ${method.name}`}>
          {label}
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {method.supports.map((s) => (
          <DropdownMenuItem key={s.provider_id} disabled={!s.configured} onSelect={() => pick(s)}>
            <div className="flex flex-1 flex-col">
              <span>{s.provider_name}</span>
              <span className="text-muted-foreground text-xs">{supportLine(s)}</span>
            </div>
            {s.provider_id === method.provider_id && <Check />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FeeCell({ method }: { method: PaymentMethod }) {
  const canManage = usePermission("payments.manage");
  const s = supportOf(method);
  const label = s ? feeLabel(s.fee_flat, s.fee_percent) : "—";
  if (!canManage || !method.supports.length) return <span className="tabular-nums">{label}</span>;
  return (
    <FormDialog
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2.5 tabular-nums"
          aria-label={`Fee of ${method.name}: ${label}`}
        >
          {label}
          <Pencil className="text-muted-foreground" />
        </Button>
      }
      title={`Fee of ${method.name}`}
      description="What the provider charges for each order paid with this method."
      className="sm:max-w-md"
    >
      {(close) => <FeeForm method={method} onDone={close} />}
    </FormDialog>
  );
}

function StatusCell({ method }: { method: PaymentMethod }) {
  const canManage = usePermission("payments.manage");
  const setMethod = useSetPaymentMethod();
  const blocked = method.is_active ? undefined : cannotSwitchOn(method);
  const toggle = (
    <Switch
      checked={method.is_active}
      disabled={!canManage || setMethod.isPending || !!blocked}
      aria-label={`${method.name} active`}
      onCheckedChange={(is_active) => setMethod.mutate({ id: method.id, provider_id: method.provider_id, is_active })}
    />
  );
  return (
    <span className="inline-flex items-center gap-2">
      {blocked && canManage ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>{toggle}</span>
          </TooltipTrigger>
          <TooltipContent>{blocked.long}</TooltipContent>
        </Tooltip>
      ) : (
        toggle
      )}
      <span className={method.is_active ? undefined : "text-muted-foreground"}>
        {method.is_active ? "Active" : (blocked?.short ?? "Off")}
      </span>
    </span>
  );
}

function MethodRow({ method }: { method: PaymentMethod }) {
  const [refused, setRefused] = useState<string>();
  const s = supportOf(method);
  return (
    <>
      <TableRow className={cn(refused && "border-b-0")}>
        <TableCell className={cn(!method.is_active && "[&_.font-medium]:text-muted-foreground")}>
          <MethodCell method={method} />
        </TableCell>
        <TableCell>
          <ProviderPicker method={method} onRefused={setRefused} />
        </TableCell>
        <TableCell className="text-muted-foreground font-mono text-xs">{s?.provider_channel ?? "—"}</TableCell>
        <TableCell>
          <FeeCell method={method} />
        </TableCell>
        <TableCell>
          <div className="flex flex-wrap gap-1">
            {method.platforms.map((p) => (
              <Badge key={p} variant="outline">
                {platformLabel(p)}
              </Badge>
            ))}
          </div>
        </TableCell>
        <TableCell>
          <StatusCell method={method} />
        </TableCell>
      </TableRow>
      {refused && (
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={COLUMNS} className="pt-0">
            <p role="alert" className="text-destructive flex items-center gap-2 text-sm">
              <CircleAlert className="size-4 shrink-0" />
              {refused}
            </p>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function Methods({ data, error, isPending }: ReturnType<typeof usePaymentMethods>) {
  const groups = METHOD_GROUPS.map((g) => ({
    ...g,
    methods: (data ?? []).filter((m) => m.group === g.value).toSorted((a, b) => a.sort_order - b.sort_order),
  })).filter((g) => g.methods.length > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Methods</CardTitle>
        <CardDescription>
          Each method is handled by one provider, picked among those supporting it. The app offers active methods on
          their platforms, in this order, with their icon. Click an icon to upload, replace or remove it; without one
          the app shows its group&apos;s icon.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <ErrorState error={error} />}
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Method</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Provider&apos;s channel</TableHead>
                <TableHead>Fee</TableHead>
                <TableHead>Platforms</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending ? (
                <TableSkeleton columns={COLUMNS} rows={5} />
              ) : !groups.length ? (
                <TableEmpty
                  columns={COLUMNS}
                  title="No payment methods"
                  description="Methods come with the providers' adapters on the server."
                />
              ) : (
                groups.map((g) => [
                  <TableRow key={g.value} className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={COLUMNS} className="py-1.5 text-xs font-medium">
                      {g.label}
                    </TableCell>
                  </TableRow>,
                  ...g.methods.map((m) => <MethodRow key={m.id} method={m} />),
                ])
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

export function MethodsView() {
  const methods = usePaymentMethods();
  return (
    <>
      <PageHeader title="Payment methods" description="How users pay, and which provider handles each method." />
      <Providers methods={methods.data ?? []} />
      <Methods {...methods} />
    </>
  );
}
