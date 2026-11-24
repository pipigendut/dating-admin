"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { api } from "@/lib/api/client";
import type { Me, Meta, Permission } from "@/lib/api/types";

export const authKeys = {
  me: ["auth", "me"] as const,
  meta: ["meta"] as const,
};

/** The signed-in admin. Permissions drive what the dashboard shows. */
export function useMe() {
  return useQuery({ queryKey: authKeys.me, queryFn: () => api<Me>("/auth/me"), staleTime: 60_000 });
}

/** Whether the signed-in admin holds a permission (false while loading). */
export function usePermission(permission: Permission): boolean {
  const { data } = useMe();
  return !!data && (data.is_super || data.permissions.includes(permission));
}

/** Fixed choices for forms (permission catalog, item types, placements, ...). */
export function useMeta() {
  return useQuery({ queryKey: authKeys.meta, queryFn: () => api<Meta>("/meta"), staleTime: Infinity });
}

export function useLogin() {
  return useMutation({
    meta: { silent: true }, // the form shows its own error
    mutationFn: async (credentials: { email: string; password: string }) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Sign-in failed");
      return body.data as Me;
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => fetch("/api/auth/logout", { method: "POST" }),
    onSettled: () => {
      // Nothing of the previous admin's data may survive into the next session.
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      api<null>("/auth/password", { method: "POST", body }),
  });
}
