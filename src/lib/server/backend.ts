import "server-only";

import { serverEnv } from "./env";

/** Base path of the admin API on dating-backend. */
const ADMIN_API_PREFIX = "/api/admin";

export interface BackendTokens {
  access_token: string;
  access_expires_at: string;
  refresh_token: string;
  refresh_expires_at: string;
}

/**
 * Calls the admin API of dating-backend. `path` is relative to /api/admin and
 * must not leave it, so a caller can never point a request (or its token) at
 * another destination.
 */
export function backendFetch(
  path: string,
  init: RequestInit & { accessToken?: string; search?: string } = {},
): Promise<Response> {
  const { accessToken, search, headers, ...rest } = init;

  const segments = path.split("/").filter(Boolean);
  if (segments.some((s) => s === "." || s === ".." || s.includes("\\"))) {
    throw new Error("invalid backend path");
  }

  const url = new URL(`${ADMIN_API_PREFIX}/${segments.map(encodeURIComponent).join("/")}`, serverEnv.backendUrl);
  if (search) url.search = search;

  const outgoing = new Headers(headers);
  if (accessToken) outgoing.set("Authorization", `Bearer ${accessToken}`);

  return fetch(url, { ...rest, headers: outgoing, redirect: "error", cache: "no-store" });
}

/**
 * Who the admin is calling from, for the backend's session list and its per-IP
 * sign-in limit. Without these every request would look like it came from this
 * server.
 *
 * The address is only passed on behind a trusted proxy (TRUST_PROXY), and
 * then only the right-most X-Forwarded-For entry: the one that proxy added.
 * Entries further left are whatever the browser chose to send.
 */
export function clientHeaders(request: Request, trustProxy = serverEnv.trustProxy): Record<string, string> {
  const headers: Record<string, string> = {};
  const userAgent = request.headers.get("user-agent");
  if (userAgent) headers["User-Agent"] = userAgent.slice(0, 500);
  if (trustProxy) {
    const ip = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
    if (ip) headers["X-Forwarded-For"] = ip;
  }
  return headers;
}

/** Reads the backend's response envelope `{ status, message, data, errors }`. */
export async function readEnvelope<T>(res: Response): Promise<{ data?: T; message?: string; errors?: unknown }> {
  try {
    return await res.json();
  } catch {
    return { message: res.statusText };
  }
}
