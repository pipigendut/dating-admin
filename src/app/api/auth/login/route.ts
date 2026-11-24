import { z } from "zod";

import { backendFetch, clientHeaders, readEnvelope, type BackendTokens } from "@/lib/server/backend";
import { setSessionCookies } from "@/lib/server/session";

const credentials = z.object({
  email: z.email(),
  password: z.string().min(1),
});

/** Signs in and stores the tokens in httpOnly cookies. Returns the admin. */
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
  const body = await readEnvelope<BackendTokens & { admin: unknown }>(res);

  if (!res.ok || !body.data) {
    return Response.json({ status: res.status, message: body.message ?? "Sign-in failed" }, { status: res.status });
  }

  const { admin, ...tokens } = body.data;
  await setSessionCookies(tokens);
  return Response.json({ status: 200, message: "Success", data: admin });
}
