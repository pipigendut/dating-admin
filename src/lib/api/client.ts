/**
 * Browser-side client for the admin API. Requests go to this app's own route
 * handlers (/api/admin/*), which add the session token from an httpOnly cookie.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

interface Envelope<T> {
  status: number;
  message: string;
  data: T;
  errors?: unknown;
}

/** "?a=1&b=x" from the set values of `query` ("" when none). */
export function toSearch(query?: Query): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

let signingOut = false;

/** The session is gone: clear the cookies and go to the sign-in page. */
async function endSession() {
  if (signingOut || typeof window === "undefined") return;
  signingOut = true;
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  const next = window.location.pathname + window.location.search;
  // A full page load on purpose: this runs outside React (no router here) and
  // must drop every bit of the previous session's in-memory state.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

async function parse<T>(res: Response): Promise<T> {
  const envelope = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok) {
    if (res.status === 401) void endSession();
    throw new ApiError(res.status, envelope?.message ?? res.statusText ?? "Request failed", envelope?.errors);
  }
  return (envelope?.data ?? null) as T;
}

/** Calls the admin API; `path` is relative to /api/admin, e.g. "/users". */
export async function api<T>(path: string, { method = "GET", body, query, signal }: RequestOptions = {}): Promise<T> {
  const res = await fetch(`/api/admin${path}${toSearch(query)}`, {
    method,
    signal,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return parse<T>(res);
}

/**
 * Downloads a file the admin API serves (e.g. a CSV export) and saves it under
 * the name the API gives it.
 */
export async function downloadFile(path: string, query?: Query): Promise<void> {
  const res = await fetch(`/api/admin${path}${toSearch(query)}`);
  if (!res.ok) await parse<never>(res);
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1];
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name ?? path.split("/").at(-1)!;
  link.click();
  URL.revokeObjectURL(url);
}

/** Uploads an admin file (an announcement image, an event cover or a payment method icon) and returns the stored media. */
export async function uploadFile<T>(file: File, purpose: string): Promise<T> {
  // Make sure the session is fresh first: the upload handler cannot refresh it.
  await api("/auth/me");
  const form = new FormData();
  form.set("file", file);
  form.set("purpose", purpose);
  return parse<T>(await fetch("/api/uploads", { method: "POST", body: form }));
}

/** A readable message for any error thrown by a request. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}
