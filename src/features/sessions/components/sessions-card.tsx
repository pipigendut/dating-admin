"use client";

import { LogOut, Monitor, Smartphone } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLogout } from "@/features/auth/api";
import type { AdminSession } from "@/lib/api/types";
import { formatDateTime, formatRelative } from "@/lib/format";

import { useRevokeAllSessions, useRevokeSession, useSessions, type SessionOwner } from "../api";
import { describeUserAgent, isMobileUserAgent } from "../user-agent";

/** Your own sessions, as shown on the Account page. */
export function SessionsCard() {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Where you&apos;re signed in</CardTitle>
        <CardDescription>Signing a session out takes effect on its next request.</CardDescription>
        <CardAction>
          <RevokeAllButton owner="me" />
        </CardAction>
      </CardHeader>
      <CardContent>
        <SessionList owner="me" />
      </CardContent>
    </Card>
  );
}

/** Signs out every other session (yourself) or every session (another admin). Hidden when there is none. */
export function RevokeAllButton({ owner }: { owner: SessionOwner }) {
  const { data: sessions } = useSessions(owner);
  const revokeAll = useRevokeAllSessions(owner);
  const self = owner === "me";
  const count = sessions?.filter((s) => !s.current).length ?? 0;
  if (count === 0) return null;

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          <LogOut /> {self ? "Sign out other sessions" : "Sign out everywhere"}
        </Button>
      }
      title={self ? "Sign out other sessions?" : "Sign this admin out everywhere?"}
      description={
        self
          ? "Every other browser signed in to your account is signed out. This one stays signed in."
          : "Every browser this admin is signed in on is signed out. They can sign in again with their password."
      }
      confirmLabel="Sign out"
      destructive
      onConfirm={() => revokeAll.mutateAsync()}
    />
  );
}

interface SessionListProps {
  owner: SessionOwner;
  /** Whether revoke buttons are shown (always true for your own sessions). */
  canRevoke?: boolean;
}

/** The open sessions of an admin, newest activity first. */
export function SessionList({ owner, canRevoke = true }: SessionListProps) {
  const { data: sessions, error, isPending } = useSessions(owner);

  if (error) return <ErrorState error={error} />;
  if (isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  if (sessions.length === 0) return <p className="text-muted-foreground text-sm">Not signed in anywhere.</p>;

  return (
    <ul className="divide-y">
      {sessions.map((session) => (
        <SessionRow key={session.id} session={session} owner={owner} canRevoke={canRevoke} />
      ))}
    </ul>
  );
}

function SessionRow({ session, owner, canRevoke }: { session: AdminSession; owner: SessionOwner; canRevoke: boolean }) {
  const revoke = useRevokeSession(owner);
  const logout = useLogout();
  const Icon = isMobileUserAgent(session.user_agent) ? Smartphone : Monitor;

  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <Icon className="text-muted-foreground size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 font-medium">
          {describeUserAgent(session.user_agent)}
          {session.current && <Badge variant="secondary">This browser</Badge>}
        </div>
        <div className="text-muted-foreground truncate text-xs" title={session.user_agent}>
          {[
            session.ip || "Unknown address",
            `signed in ${formatDateTime(session.signed_in_at)}`,
            `active ${formatRelative(session.last_active_at)}`,
          ].join(" · ")}
        </div>
      </div>
      {session.current ? (
        <Button variant="ghost" size="sm" onClick={() => logout.mutate()} disabled={logout.isPending}>
          Sign out
        </Button>
      ) : (
        canRevoke && (
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="sm">
                Revoke
              </Button>
            }
            title="Sign this session out?"
            description={`${describeUserAgent(session.user_agent)}${session.ip ? ` at ${session.ip}` : ""} will have to sign in again.`}
            confirmLabel="Sign out"
            destructive
            onConfirm={() => revoke.mutateAsync(session.id)}
          />
        )
      )}
    </li>
  );
}
