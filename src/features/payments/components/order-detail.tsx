"use client";

import { ArrowLeft, ChevronRight, CircleAlert, Clock, Copy, Info, Receipt, Undo2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/shared/page-header";
import { SafeImage } from "@/components/shared/safe-image";
import { ErrorState } from "@/components/shared/states";
import { OrderStatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrder, usePaymentMethods, usePaymentProviders } from "@/features/payments/api";
import { formatSeconds, givesLabel, platformLabel, shortId } from "@/features/payments/format";
import { ordersHref } from "@/features/payments/order-filters";
import type { Checkout, OrderDetail as Detail, PaymentEvent } from "@/lib/api/types";
import { formatDateTime, formatMoney, formatPercent, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words", className)}>{children}</dd>
    </>
  );
}

/** What happened to the order, when it is not simply paid. */
function StatusNote({ order, provider }: { order: Detail; provider: string }) {
  const note = (tone: "info" | "warn" | "error", icon: ReactNode, children: ReactNode) => (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border p-3 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
        tone === "info" && "border-blue-500/30 bg-blue-500/5",
        tone === "warn" && "border-amber-500/30 bg-amber-500/5",
        tone === "error" && "border-destructive/30 bg-destructive/5 text-destructive",
      )}
    >
      {icon}
      <span>{children}</span>
    </div>
  );
  switch (order.status) {
    case "refunded":
      return note(
        "info",
        <Undo2 />,
        <>
          <b>Refunded on {formatDateTime(order.refunded_at ?? undefined)}.</b> The refund was made at {provider}; the
          reason the provider sent is in its event below.
        </>,
      );
    case "pending":
      return note(
        "warn",
        <Clock />,
        <>
          <b>Waiting for payment.</b>
          {order.expires_at && ` Expires ${formatDateTime(order.expires_at)} (${formatRelative(order.expires_at)}).`}
        </>,
      );
    case "failed":
      return note(
        "error",
        <CircleAlert />,
        <>
          <b>Failed.</b> {order.failure_reason ?? "The provider gave no reason."}
        </>,
      );
    case "expired":
      return note(
        "warn",
        <Clock />,
        <>
          <b>Expired.</b> It was not paid by {formatDateTime(order.expires_at ?? undefined)}.
        </>,
      );
    case "canceled":
      return note(
        "warn",
        <Info />,
        <>
          <b>Canceled.</b> {order.failure_reason ?? "Nothing was paid."}
        </>,
      );
    case "paid":
      return null;
  }
}

function Summary({ order, method, provider }: { order: Detail; method: string; provider: string }) {
  const money = (n: number) => formatMoney(n, order.currency);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2 text-sm">
          <Row label="Product">
            {order.product.name} <span className="text-muted-foreground font-mono text-xs">{order.product.code}</span>{" "}
            <span className="text-muted-foreground">· {givesLabel(order.product)}</span>
          </Row>
          {order.credit > 0 && (
            <Row label="Upgrade credit" className="tabular-nums">
              {money(order.credit)} off{" "}
              {order.credit_order_id && (
                <Link href={`/orders/${order.credit_order_id}`} className="text-muted-foreground underline-offset-4 hover:underline">
                  from the replaced pass
                </Link>
              )}
            </Row>
          )}
          <Row label="Amount" className="tabular-nums">
            {money(order.amount)}
            {order.credit > 0 && order.amount === 0 && <span className="text-muted-foreground"> · converted, nothing paid</span>}
          </Row>
          {order.days !== null && (
            <Row label="Days given" className="tabular-nums">
              {order.days} days, starting when paid
            </Row>
          )}
          {order.fee === null ? (
            <Row label="Fee / net" className="text-muted-foreground">
              — (not paid)
            </Row>
          ) : (
            <>
              <Row label="Fee" className="tabular-nums">
                {money(order.fee)}
                {order.amount > 0 && (
                  <span className="text-muted-foreground"> ({formatPercent((order.fee / order.amount) * 100)})</span>
                )}
              </Row>
              <Row label="Net" className="font-medium tabular-nums">
                {order.net === null ? "—" : money(order.net)}
              </Row>
            </>
          )}
          <Row label="Method">
            {method} <span className="text-muted-foreground">via {provider}</span>
          </Row>
          <Row label="Platform">{platformLabel(order.platform)}</Row>
          {order.provider_ref && (
            <Row label="Provider ref" className="font-mono text-xs leading-5">
              {order.provider_ref}
            </Row>
          )}
          {order.store_original_ref && (
            <Row label="Original purchase" className="font-mono text-xs leading-5">
              {order.store_original_ref}
            </Row>
          )}
          <Row label="Created">{formatDateTime(order.created_at)}</Row>
          {order.expires_at && <Row label="Expires">{formatDateTime(order.expires_at)}</Row>}
          {order.paid_at && <Row label="Paid">{formatDateTime(order.paid_at)}</Row>}
          {order.refunded_at && <Row label="Refunded">{formatDateTime(order.refunded_at)}</Row>}
        </dl>
      </CardContent>
    </Card>
  );
}

function EventItem({ event, open }: { event: PaymentEvent; open: boolean }) {
  const state = event.error ? "changed nothing" : event.processed_at ? "processed" : "not processed yet";
  return (
    <li className="relative pl-6">
      <span
        className={cn(
          "absolute top-1.5 left-0 size-2.5 rounded-full border-2",
          event.error ? "border-muted-foreground bg-background" : "border-primary bg-primary",
        )}
      />
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-mono text-sm font-medium">{event.event_type}</span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {formatSeconds(event.received_at)} · {state}
        </span>
        <span className="text-muted-foreground font-mono text-xs" title={event.external_id}>
          {event.external_id.length > 12 ? `${event.external_id.slice(0, 8)}…` : event.external_id}
        </span>
      </div>
      {event.error && (
        <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-sm">
          <Info className="size-3.5 shrink-0" /> {event.error}
        </p>
      )}
      <details className="group mt-1.5" open={open}>
        <summary className="text-muted-foreground hover:text-foreground flex w-fit cursor-pointer list-none items-center gap-1 text-xs">
          <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" /> Raw payload
        </summary>
        <pre className="bg-muted mt-1.5 max-h-80 overflow-auto rounded-md p-3 font-mono text-xs leading-5">
          {JSON.stringify(event.payload, null, 2)}
        </pre>
      </details>
    </li>
  );
}

function Events({ order }: { order: Detail }) {
  const events = order.events.toSorted((a, b) => a.received_at.localeCompare(b.received_at));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment events</CardTitle>
        <CardDescription>Every notification the provider sent about this order, as received.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="before:bg-border relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[4.5px] before:w-px">
          <li className="relative pl-6">
            <span className="border-muted-foreground bg-background absolute top-1.5 left-0 size-2.5 rounded-full border-2" />
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-sm font-medium">Order created</span>
              <span className="text-muted-foreground text-xs tabular-nums">{formatSeconds(order.created_at)}</span>
            </div>
          </li>
          {events.map((e, i) => (
            <EventItem key={e.id} event={e} open={order.status === "refunded" && i === events.length - 1} />
          ))}
        </ol>
        {!events.length && (
          <p className="text-muted-foreground mt-4 text-sm">
            {order.platform === "web" ? "The provider has sent nothing yet." : "No notification from the store yet."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function UserCard({ order }: { order: Detail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>User</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <UserAvatar name={order.user_name} className="size-9" />
          <div className="flex min-w-0 flex-col">
            <Link href={`/users/${order.user_id}`} className="truncate font-medium hover:underline">
              {order.user_name}
            </Link>
            <span className="text-muted-foreground truncate text-xs">{order.user_email ?? shortId(order.user_id)}</span>
          </div>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={ordersHref({ user_id: order.user_id })}>
            <Receipt /> Their orders
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function CheckoutCard({ checkout }: { checkout: Checkout }) {
  const mono = "font-mono text-xs leading-5 break-all";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Checkout</CardTitle>
        <CardDescription>What the app showed to pay.</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
          {checkout.bank && <Row label="Bank">{checkout.bank.toUpperCase()}</Row>}
          {checkout.va_number && (
            <Row label="VA number" className={mono}>
              {checkout.va_number}
            </Row>
          )}
          {checkout.biller_code && (
            <Row label="Biller code" className={mono}>
              {checkout.biller_code}
            </Row>
          )}
          {checkout.bill_key && (
            <Row label="Bill key" className={mono}>
              {checkout.bill_key}
            </Row>
          )}
          {checkout.qr_image_url && (
            <Row label="QR code">
              <SafeImage src={checkout.qr_image_url} alt="QR code" className="size-32 rounded-md border" />
            </Row>
          )}
          {checkout.qr_string && (
            <Row label="QR string" className={cn(mono, "line-clamp-3")}>
              {checkout.qr_string}
            </Row>
          )}
          {checkout.redirect_url && (
            <Row label="Payment page" className={mono}>
              <a href={checkout.redirect_url} target="_blank" rel="noreferrer" className="underline">
                {checkout.redirect_url}
              </a>
            </Row>
          )}
          {checkout.deeplink && (
            <Row label="Deeplink" className={mono}>
              {checkout.deeplink}
            </Row>
          )}
        </dl>
      </CardContent>
    </Card>
  );
}

export function OrderDetail({ id }: { id: string }) {
  const { data: order, error, isPending } = useOrder(id);
  const methods = usePaymentMethods();
  const providers = usePaymentProviders();
  if (error) return <ErrorState error={error} />;
  if (isPending || !order) return <Skeleton className="h-96 w-full" />;

  const method = methods.data?.find((m) => m.code === order.method)?.name ?? order.method;
  const provider = providers.data?.find((p) => p.code === order.provider)?.name ?? order.provider;
  const copy = async () => {
    await navigator.clipboard.writeText(order.number);
    toast.success(`${order.number} copied`);
  };

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/orders">
          <ArrowLeft /> Orders
        </Link>
      </Button>

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{order.number}</span>
            <OrderStatusBadge status={order.status} />
            {order.environment === "sandbox" && <ToneBadge tone="amber">Sandbox</ToneBadge>}
            {order.is_renewal && <Badge variant="outline">Renewal</Badge>}
          </span>
        }
        description={`${order.product.name} · ${formatMoney(order.amount, order.currency)} · ${method} via ${provider}`}
        actions={
          <Button variant="outline" onClick={copy}>
            <Copy /> Copy number
          </Button>
        }
      />

      <StatusNote order={order} provider={provider} />

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Summary order={order} method={method} provider={provider} />
          <Events order={order} />
        </div>
        <div className="space-y-6">
          <UserCard order={order} />
          {order.checkout && <CheckoutCard checkout={order.checkout} />}
        </div>
      </div>
    </>
  );
}
