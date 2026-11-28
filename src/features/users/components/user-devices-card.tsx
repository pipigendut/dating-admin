"use client";

import { Bell, BellOff, Monitor, Smartphone } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermission } from "@/features/auth/api";
import { describeUserAgent } from "@/features/sessions/user-agent";
import { useSignOutDevice, useUserDevices } from "@/features/users/api";
import type { UserDevice } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";

const PLATFORM: Record<UserDevice["platform"], string> = { ios: "iOS", android: "Android", web: "Web" };

/** What to call a device: its name or model in the app, the browser on the web. */
export function deviceLabel(device: UserDevice): string {
  if (device.platform === "web") return describeUserAgent(device.user_agent);
  return device.device_name || device.device_model || `${PLATFORM[device.platform]} device`;
}

/**
 * The installs a user signed in on: phones and browsers, signed in or not.
 * Signing one out ends its sessions and its push notifications; the user's
 * other devices stay signed in.
 */
export function UserDevicesCard({ id }: { id: string }) {
  const { data: devices, error, isPending } = useUserDevices(id);
  const signedIn = devices?.filter((d) => !d.signed_out_at).length ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Devices
          {devices && (
            <Badge variant="secondary">
              {signedIn} signed in{devices.length > signedIn ? ` · ${devices.length - signedIn} signed out` : ""}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Where this user uses the app. Signing a device out ends its sessions and its notifications; their other
          devices stay signed in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState error={error} />
        ) : isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : devices.length === 0 ? (
          <p className="text-muted-foreground text-sm">Has not signed in on any device.</p>
        ) : (
          <ul className="divide-y">
            {devices.map((device) => (
              <DeviceRow key={device.id} userId={id} device={device} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DeviceRow({ userId, device }: { userId: string; device: UserDevice }) {
  const canSignOut = usePermission("users.manage");
  const signOut = useSignOutDevice(userId);
  const Icon = device.platform === "web" ? Monitor : Smartphone;
  const out = !!device.signed_out_at;
  const label = deviceLabel(device);

  const about = [
    device.platform !== "web" && device.device_model && device.device_model !== label ? device.device_model : null,
    device.os_version || null,
    device.app_version ? `app ${device.app_version}` : null,
  ].filter(Boolean);
  const activity = [
    device.last_ip || "Unknown address",
    `signed in ${formatDateTime(device.last_login_at)}`,
    out ? `signed out ${formatRelative(device.signed_out_at!)}` : `active ${formatRelative(device.last_seen_at)}`,
  ];

  return (
    <li className={`flex items-center gap-3 py-3 first:pt-0 last:pb-0 ${out ? "opacity-60" : ""}`}>
      <Icon className="text-muted-foreground size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 font-medium">
          {label}
          <Badge variant="outline">{PLATFORM[device.platform]}</Badge>
          {out ? (
            <Badge variant="outline">Signed out</Badge>
          ) : device.push ? (
            <span
              className="text-muted-foreground inline-flex items-center gap-1 text-xs font-normal"
              title="Gets push notifications"
            >
              <Bell className="size-3.5" aria-hidden /> Push on
            </span>
          ) : (
            <span
              className="text-muted-foreground inline-flex items-center gap-1 text-xs font-normal"
              title="No push notifications"
            >
              <BellOff className="size-3.5" aria-hidden /> Push off
            </span>
          )}
        </div>
        {about.length > 0 && <div className="text-muted-foreground truncate text-xs">{about.join(" · ")}</div>}
        <div className="text-muted-foreground truncate text-xs" title={device.user_agent || undefined}>
          {activity.join(" · ")}
        </div>
      </div>
      {!out && canSignOut && (
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="sm">
              Sign out
            </Button>
          }
          title={`Sign out ${label}?`}
          description="Its sessions end and it stops getting notifications. The user's other devices stay signed in, and they can sign in on this one again. Recorded in the audit log."
          confirmLabel="Sign out"
          destructive
          onConfirm={() => signOut.mutateAsync(device.id)}
        />
      )}
    </li>
  );
}
