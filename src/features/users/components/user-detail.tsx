"use client";

import { ArrowLeft, BadgeCheck, Ban, Gift, Receipt, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

import { SafeImage } from "@/components/shared/safe-image";
import { Can } from "@/components/shared/can";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/states";
import { ToneBadge, UserStatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ordersHref } from "@/features/payments/order-filters";
import { useUnbanUser, useUser } from "@/features/users/api";
import type { UserDetail } from "@/lib/api/types";
import { formatDate, formatDateTime, formatRelative, humanize } from "@/lib/format";

import { BanUserDialog, GrantConsumableDialog, GrantSubscriptionDialog } from "./user-actions";
import { UserBlocksCard } from "./user-blocks-card";
import { UserDevicesCard } from "./user-devices-card";
import { UserReportsCard } from "./user-reports-card";

const STORES = { ios: "App Store", android: "Google Play" } as const;
const SOURCES = { paid: "Paid", promo: "Promo code", admin: "Given by an admin" } as const;

/** The user's subscription: where it comes from, its renewal, and the days carried past a store period. */
export function SubscriptionDetails({ sub }: { sub: NonNullable<UserDetail["subscription"]> }) {
  const from = sub.store ? STORES[sub.store] : sub.source === "paid" ? "Web pass" : SOURCES[sub.source];
  return (
    <dl>
      <Detail label="Plan">{sub.plan_name}</Detail>
      <Detail label="From">
        {from}
        {sub.order_id && (
          <>
            {" · "}
            <Link href={`/orders/${sub.order_id}`} className="underline-offset-4 hover:underline">
              order
            </Link>
          </>
        )}
      </Detail>
      <Detail label="Since">{formatDate(sub.started_at)}</Detail>
      {sub.store && sub.period_ends_at && (
        <Detail label={sub.renews ? "Renews" : "Period ends"}>{formatDate(sub.period_ends_at)}</Detail>
      )}
      {sub.carried_days > 0 && (
        <Detail label="Carried days">
          +{sub.carried_days} after the store period
        </Detail>
      )}
      <Detail label="Until">{formatDateTime(sub.expired_at)}</Detail>
      <Detail label="Renewal">{sub.store ? (sub.renews ? "On" : "Off") : "None"}</Detail>
      {sub.reminded_for && <Detail label="Reminded">of the end on {formatDate(sub.reminded_for)}</Detail>}
    </dl>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2">{children}</dd>
    </div>
  );
}

export function UserDetailView({ id }: { id: string }) {
  const { data: user, error, isPending } = useUser(id);
  const unban = useUnbanUser(id);

  if (error) return <ErrorState error={error} />;
  if (isPending || !user) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const isBanned = user.status === "banned";

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/users">
          <ArrowLeft /> Users
        </Link>
      </Button>

      <PageHeader
        title={user.full_name || "Unnamed user"}
        description={user.email}
        actions={
          <>
            <Can permission="users.grant">
              <GrantSubscriptionDialog
                user={user}
                trigger={
                  <Button variant="outline">
                    <Sparkles /> Subscription
                  </Button>
                }
              />
              <GrantConsumableDialog
                user={user}
                trigger={
                  <Button variant="outline">
                    <Gift /> Boosts & crushes
                  </Button>
                }
              />
            </Can>
            <Can permission="users.manage">
              {isBanned ? (
                <ConfirmDialog
                  trigger={
                    <Button variant="outline">
                      <ShieldCheck /> Lift ban
                    </Button>
                  }
                  title="Lift the ban?"
                  description={`${user.full_name} will be able to sign in again.`}
                  confirmLabel="Lift ban"
                  onConfirm={() => unban.mutateAsync(undefined)}
                />
              ) : (
                <BanUserDialog
                  user={user}
                  trigger={
                    <Button variant="destructive">
                      <Ban /> Ban
                    </Button>
                  }
                />
              )}
            </Can>
          </>
        }
      />

      {isBanned && (
        <div className="border-destructive/30 bg-destructive/5 rounded-lg border p-4 text-sm">
          <p className="font-medium">Banned {formatRelative(user.banned_at)}</p>
          {user.ban_reason && <p className="text-muted-foreground mt-1">Reason: {user.ban_reason}</p>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex items-center gap-4">
              <UserAvatar name={user.full_name} src={user.photo_url} className="size-16" />
              <div className="flex flex-wrap gap-2">
                <UserStatusBadge status={user.status} />
                {user.verified_at ? (
                  <ToneBadge tone="green">
                    <BadgeCheck className="size-3" /> Verified {formatDate(user.verified_at)}
                  </ToneBadge>
                ) : (
                  <ToneBadge tone="gray">Not verified</ToneBadge>
                )}
                {user.is_premium && <ToneBadge tone="amber">Premium</ToneBadge>}
              </div>
            </div>
            <dl>
              <Detail label="Age">{user.age || "—"}</Detail>
              <Detail label="Gender">{user.gender ?? "—"}</Detail>
              <Detail label="Height">{user.height_cm ? `${user.height_cm} cm` : "—"}</Detail>
              <Detail label="Location">
                {[user.location_city, user.location_country].filter(Boolean).join(", ") || "—"}
              </Detail>
              <Detail label="Bio">{user.bio || "—"}</Detail>
              <Detail label="Interests">
                {user.interests.length ? (
                  <div className="flex flex-wrap gap-1">
                    {user.interests.map((i) => (
                      <Badge key={i} variant="outline">
                        {i}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  "—"
                )}
              </Detail>
              <Detail label="Joined">{formatDateTime(user.created_at)}</Detail>
              <Detail label="Last active">{formatRelative(user.last_active_at)}</Detail>
              <Detail label="Devices">{user.device_count}</Detail>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Subscription</CardTitle>
              <Can permission="payments.view">
                <CardAction>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={ordersHref({ user_id: user.id })}>
                      <Receipt /> Orders
                    </Link>
                  </Button>
                </CardAction>
              </Can>
            </CardHeader>
            <CardContent className="text-sm">
              {user.subscription ? (
                <SubscriptionDetails sub={user.subscription} />
              ) : (
                <p className="text-muted-foreground">Free plan</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Balances</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {Object.keys(user.consumables).length ? (
                <dl>
                  {Object.entries(user.consumables).map(([type, amount]) => (
                    <Detail key={type} label={humanize(type)}>
                      {amount}
                    </Detail>
                  ))}
                </dl>
              ) : (
                <p className="text-muted-foreground">No boosts or crushes</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
        </CardHeader>
        <CardContent>
          {user.photos.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {user.photos.map((photo) => (
                <a
                  key={photo.id}
                  href={photo.media.url}
                  target="_blank"
                  rel="noreferrer"
                  className="relative block overflow-hidden rounded-lg border"
                >
                  <SafeImage src={photo.media.url} alt="" className="aspect-[3/4] w-full object-cover" />
                  {photo.is_main && <Badge className="absolute top-2 left-2">Main</Badge>}
                </a>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No photos</p>
          )}
          <Can permission="media.view">
            <Button variant="link" asChild className="mt-2 px-0">
              <Link href={`/media?owner_id=${user.id}`}>All files of this user →</Link>
            </Button>
          </Can>
        </CardContent>
      </Card>

      <UserDevicesCard id={user.id} />
      <Can permission="reports.view">
        <UserReportsCard id={user.id} />
      </Can>
      <UserBlocksCard id={user.id} />
    </>
  );
}
