"use client";

import type { ReactNode } from "react";

import { usePermission } from "@/features/auth/api";
import type { Permission } from "@/lib/api/types";

/**
 * Renders its children only for admins holding `permission`. This hides UI the
 * admin cannot use; the backend enforces the same rule on every request.
 */
export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return usePermission(permission) ? children : fallback;
}
