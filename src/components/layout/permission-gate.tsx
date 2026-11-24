"use client";

import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/features/auth/api";
import type { Permission } from "@/lib/api/types";

/**
 * Wraps a page that needs `permission`. Admins without it see an explanation
 * instead of a page full of failing requests. (The backend still enforces it.)
 */
export function PermissionGate({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { data: me, isPending } = useMe();

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!me || !(me.is_super || me.permissions.includes(permission))) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <ShieldAlert className="text-muted-foreground size-10" />
        <h1 className="text-lg font-semibold">You do not have access to this page</h1>
        <p className="text-muted-foreground max-w-md text-sm">
          It needs the <code className="bg-muted rounded px-1">{permission}</code> permission. Ask a super admin to add
          it to your role.
        </p>
      </div>
    );
  }
  return children;
}
