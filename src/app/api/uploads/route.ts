import { backendFetch, readEnvelope } from "@/lib/server/backend";
import { readSessionCookies } from "@/lib/server/session";

interface UploadTicket {
  media_id: string;
  upload_url: string;
  method: string;
  headers: Record<string, string>;
}

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Uploads an admin file (an announcement image, an event cover or a payment method icon) through the backend's media flow:
 * request an upload URL, send the file to storage, confirm. Done on the server
 * so the storage bucket needs no CORS rules for the dashboard's origin.
 *
 * The client calls /api/admin first (to refresh an expired session), so a
 * missing access token here means the admin is signed out.
 */
export async function POST(request: Request) {
  // The upload's uuid in the backend's logs, on both its calls and the answer.
  const requestId = request.headers.get("x-request-id")?.slice(0, 64);
  const idHeader: Record<string, string> = requestId ? { "X-Request-ID": requestId } : {};
  const { accessToken } = await readSessionCookies();
  if (!accessToken) {
    return Response.json({ status: 401, message: "Your session has ended. Sign in again." }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const purpose = form?.get("purpose");
  if (!(file instanceof File) || typeof purpose !== "string") {
    return Response.json({ status: 400, message: "A file and a purpose are required" }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return Response.json({ status: 413, message: "The file must be between 1 byte and 10 MB" }, { status: 413 });
  }

  const created = await backendFetch("media/uploads", {
    method: "POST",
    accessToken,
    headers: { "Content-Type": "application/json", ...idHeader },
    body: JSON.stringify({ purpose, mime_type: file.type, size_bytes: file.size }),
  });
  const ticket = await readEnvelope<UploadTicket>(created);
  if (!created.ok || !ticket.data) {
    return Response.json(
      { status: created.status, message: ticket.message ?? "Upload refused" },
      { status: created.status, headers: idHeader },
    );
  }

  const stored = await fetch(ticket.data.upload_url, {
    method: ticket.data.method,
    headers: ticket.data.headers,
    body: Buffer.from(await file.arrayBuffer()),
    redirect: "error",
  });
  if (!stored.ok) {
    return Response.json({ status: 502, message: `Storage refused the file (${stored.status})` }, { status: 502, headers: idHeader });
  }

  const completed = await backendFetch(`media/uploads/${ticket.data.media_id}/complete`, {
    method: "POST",
    accessToken,
    headers: { "Content-Type": "application/json", ...idHeader },
    body: "{}",
  });
  return new Response(completed.body, {
    status: completed.status,
    headers: { "Content-Type": completed.headers.get("content-type") ?? "application/json", ...idHeader },
  });
}
