import { z } from "zod";

import { backendFetch, clientHeaders, readEnvelope } from "@/lib/server/backend";
import { setMfaCookie } from "@/lib/server/session";

const credentials = z.object({
  email: z.email(),
  password: z.string().min(1),
});

/**
 * Sign-in, step 1: the password. Two-factor authentication is mandatory, so
 * this never signs in by itself: it keeps the MFA token in an httpOnly cookie
 * and tells the page whether the admin enters a code or sets 2FA up first.
 */
export async function POST(request: Request) {
  const parsed = credentials.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ status: 400, message: "Enter your email and password" }, { status: 400 });
  }

  const res = await backendFetch("auth/login", {
    method: "POST",
    headers: { ...clientHeaders(request), "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
  });
  const body = await readEnvelope<{ mfa_token: string; expires_at: string; setup_required: boolean }>(res);

  if (!res.ok || !body.data) {
    return Response.json({ status: res.status, message: body.message ?? "Sign-in failed" }, { status: res.status });
  }

  await setMfaCookie(body.data.mfa_token, body.data.expires_at);
  return Response.json({ status: 200, message: "Success", data: { setup_required: body.data.setup_required } });
}
