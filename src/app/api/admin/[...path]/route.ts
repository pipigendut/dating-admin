import type { NextRequest } from "next/server";

import { backendFetch, clientHeaders } from "@/lib/server/backend";
import { clearSessionCookies, readSessionCookies, refreshTokens, setSessionCookies } from "@/lib/server/session";

/**
 * Backend-for-frontend: forwards /api/admin/* from the browser to the admin API
 * of dating-backend with the admin's access token from the httpOnly cookie.
 * An expired access token is refreshed once and the request retried.
 *
 * Only the request body, its content type and its X-Request-ID are forwarded;
 * cookies and other browser headers never reach the backend. The backend's
 * X-Request-ID comes back.
 */
async function forward(request: NextRequest, ctx: RouteContext<"/api/admin/[...path]">): Promise<Response> {
  const { path } = await ctx.params;
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  const headers: Record<string, string> = {};
  const contentType = request.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;
  // The request's uuid in the backend's logs (the backend checks it is one).
  const requestId = request.headers.get("x-request-id");
  if (requestId) headers["X-Request-ID"] = requestId.slice(0, 64);

  const send = (accessToken?: string) =>
    backendFetch(path.join("/"), {
      method: request.method,
      headers,
      body,
      accessToken,
      search: request.nextUrl.search,
    });

  let { accessToken } = await readSessionCookies();
  const { refreshToken } = await readSessionCookies();

  let upstream = accessToken ? await send(accessToken) : null;

  if ((!upstream || upstream.status === 401) && refreshToken) {
    const tokens = await refreshTokens(refreshToken, clientHeaders(request));
    if (tokens) {
      await setSessionCookies(tokens);
      accessToken = tokens.access_token;
      upstream = await send(accessToken);
    } else {
      await clearSessionCookies();
    }
  }

  if (!upstream) {
    return Response.json({ status: 401, message: "Your session has ended. Sign in again." }, { status: 401 });
  }

  // Pass the backend's response through untouched, with the name of a file it serves.
  const response = new Headers({ "Content-Type": upstream.headers.get("content-type") ?? "application/json" });
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) response.set("Content-Disposition", disposition);
  const upstreamId = upstream.headers.get("x-request-id");
  if (upstreamId) response.set("X-Request-ID", upstreamId);
  return new Response(upstream.body, { status: upstream.status, headers: response });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
