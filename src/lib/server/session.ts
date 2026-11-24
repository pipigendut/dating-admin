import "server-only";

import { cookies } from "next/headers";

import { backendFetch, readEnvelope, type BackendTokens } from "./backend";
import { serverEnv } from "./env";

/**
 * The dashboard keeps the admin's tokens in httpOnly cookies, so JavaScript in
 * the page can never read them. Browser code calls the Next.js route handlers
 * (/api/admin/*), which attach the token and talk to dating-backend.
 */
export const ACCESS_COOKIE = "swipee_admin_at";
export const REFRESH_COOKIE = "swipee_admin_rt";

export async function setSessionCookies(tokens: BackendTokens): Promise<void> {
  const jar = await cookies();
  const base = { httpOnly: true, secure: serverEnv.secureCookies, path: "/" } as const;
  jar.set(ACCESS_COOKIE, tokens.access_token, {
    ...base,
    sameSite: "lax",
    expires: new Date(tokens.access_expires_at),
  });
  jar.set(REFRESH_COOKIE, tokens.refresh_token, {
    ...base,
    // Only ever sent by the browser to this site's own pages and handlers.
    sameSite: "strict",
    expires: new Date(tokens.refresh_expires_at),
  });
}

/**
 * Between the password and the 2FA code the admin holds an MFA token. It
 * lives in its own short-lived httpOnly cookie, only sent to the sign-in
 * route handlers, so page scripts never see it either.
 */
export const MFA_COOKIE = "swipee_admin_mfa";

export async function setMfaCookie(token: string, expiresAt: string): Promise<void> {
  const jar = await cookies();
  jar.set(MFA_COOKIE, token, {
    httpOnly: true,
    secure: serverEnv.secureCookies,
    sameSite: "strict",
    path: "/api/auth",
    expires: new Date(expiresAt),
  });
}

export async function readMfaCookie(): Promise<string | undefined> {
  return (await cookies()).get(MFA_COOKIE)?.value;
}

export async function clearMfaCookie(): Promise<void> {
  (await cookies()).delete({ name: MFA_COOKIE, path: "/api/auth" });
}

export async function clearSessionCookies(): Promise<void> {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function readSessionCookies(): Promise<{ accessToken?: string; refreshToken?: string }> {
  const jar = await cookies();
  return { accessToken: jar.get(ACCESS_COOKIE)?.value, refreshToken: jar.get(REFRESH_COOKIE)?.value };
}

/**
 * Refresh tokens are single-use: the backend rotates them, and treats a reused
 * one as stolen and ends every session. The dashboard often fires several
 * requests at once, which would all try to refresh with the same token. So one
 * refresh per token runs, and its result is shared with the requests that
 * arrive with the same (now old) token for a short while.
 */
const REFRESH_SHARE_MS = 30_000;
const inflight = new Map<string, { promise: Promise<BackendTokens | null>; expires: number }>();

export function refreshTokens(
  refreshToken: string,
  client: Record<string, string> = {},
): Promise<BackendTokens | null> {
  const now = Date.now();
  for (const [key, entry] of inflight) {
    if (entry.expires < now) inflight.delete(key);
  }

  const existing = inflight.get(refreshToken);
  if (existing) return existing.promise;

  const promise = (async () => {
    const res = await backendFetch("auth/refresh", {
      method: "POST",
      headers: { ...client, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const { data } = await readEnvelope<BackendTokens>(res);
    return data ?? null;
  })();

  inflight.set(refreshToken, { promise, expires: now + REFRESH_SHARE_MS });
  return promise;
}
