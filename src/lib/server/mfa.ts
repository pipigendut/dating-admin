import "server-only";

import { backendFetch, clientHeaders, readEnvelope, type BackendTokens } from "./backend";
import { clearMfaCookie, readMfaCookie, setSessionCookies } from "./session";

/**
 * Calls a second-step sign-in endpoint with the MFA token from the cookie.
 * When the step signs the admin in (tokens in the answer), the session
 * cookies are set and the MFA cookie dropped; the tokens never reach the page.
 */
export async function mfaStep(
  request: Request,
  path: "auth/2fa/setup" | "auth/2fa/activate" | "auth/2fa/verify",
  body: Record<string, unknown>,
): Promise<Response> {
  const mfaToken = await readMfaCookie();
  if (!mfaToken) {
    return Response.json({ status: 401, message: "This sign-in step has expired; sign in again" }, { status: 401 });
  }

  const res = await backendFetch(path, {
    method: "POST",
    headers: { ...clientHeaders(request), "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, mfa_token: mfaToken }),
  });
  const envelope = await readEnvelope<Record<string, unknown> & Partial<BackendTokens>>(res);
  if (!res.ok || !envelope.data) {
    return Response.json({ status: res.status, message: envelope.message ?? "Sign-in failed" }, { status: res.status });
  }

  const { access_token, access_expires_at, refresh_token, refresh_expires_at, ...rest } = envelope.data;
  if (access_token && refresh_token && access_expires_at && refresh_expires_at) {
    await setSessionCookies({ access_token, access_expires_at, refresh_token, refresh_expires_at });
    await clearMfaCookie();
  }
  return Response.json({ status: 200, message: "Success", data: rest });
}
