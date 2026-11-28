"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { api } from "@/lib/api/client";
import type { Me, Meta, Permission, TwoFactorSetup, TwoFactorStatus } from "@/lib/api/types";

export const authKeys = {
  me: ["auth", "me"] as const,
  meta: ["meta"] as const,
};

const noSubscription = () => () => {};

/**
 * False while React hydrates the server's HTML, true from then on. The server
 * renders without the signed-in admin, so anything that depends on them must
 * render the same way until hydration is over, even when the client already
 * has them cached (a part of the page that streams in later would otherwise
 * not match the server's HTML).
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

/**
 * The signed-in admin; their permissions drive what the dashboard shows.
 * Pending until hydration is over, as the server rendered it.
 */
export function useMe(): { data: Me | undefined; isPending: boolean } {
  const { data, isPending } = useQuery({ queryKey: authKeys.me, queryFn: () => api<Me>("/auth/me"), staleTime: 60_000 });
  const hydrated = useHydrated();
  return hydrated ? { data, isPending } : { data: undefined, isPending: true };
}

/** Whether the signed-in admin holds a permission (false while loading). */
export function usePermission(permission: Permission): boolean {
  const { data } = useMe();
  return !!data && (data.is_super || data.permissions.includes(permission));
}

/** Fixed choices for forms (permission catalog, item types, announcement choices, ...). */
export function useMeta() {
  return useQuery({ queryKey: authKeys.meta, queryFn: () => api<Meta>("/meta"), staleTime: Infinity });
}

/**
 * POSTs to the dashboard's own sign-in handlers (/api/auth/*), which keep
 * every token in httpOnly cookies. Throws the backend's message on failure.
 */
async function authPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new AuthStepError(json.message ?? "Sign-in failed", res.status);
  return json.data as T;
}

/** A failed sign-in step; status 401 means it expired and must restart. */
export class AuthStepError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Step 1: the password. Says whether 2FA must be set up first. */
export function useLogin() {
  return useMutation({
    meta: { silent: true }, // the form shows its own error
    mutationFn: (credentials: { email: string; password: string }) =>
      authPost<{ setup_required: boolean }>("login", credentials),
  });
}

/** First sign-in: get a 2FA secret and QR code. */
export function useTwoFactorSetup() {
  return useMutation({ meta: { silent: true }, mutationFn: () => authPost<TwoFactorSetup>("2fa/setup") });
}

/** First sign-in: confirm 2FA. Signs in and returns the recovery codes. */
export function useActivateTwoFactor() {
  return useMutation({
    meta: { silent: true },
    mutationFn: (code: string) => authPost<{ admin: Me; recovery_codes: string[] }>("2fa/activate", { code }),
  });
}

/** Step 2: a code from the authenticator, or a recovery code. */
export function useVerifyTwoFactor() {
  return useMutation({
    meta: { silent: true },
    mutationFn: (input: { code: string } | { recovery_code: string }) => authPost<{ admin: Me }>("2fa/verify", input),
  });
}

export const twoFactorKeys = { status: ["auth", "2fa"] as const };

export function useTwoFactorStatus() {
  return useQuery({ queryKey: twoFactorKeys.status, queryFn: () => api<TwoFactorStatus>("/auth/2fa") });
}

/** New recovery codes, proven with a current code. */
export function useRegenerateRecoveryCodes() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { silent: true },
    mutationFn: (code: string) =>
      api<{ recovery_codes: string[] }>("/auth/2fa/recovery-codes", { method: "POST", body: { code } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: twoFactorKeys.status }),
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
