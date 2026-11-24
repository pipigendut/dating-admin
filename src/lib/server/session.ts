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
