import { z } from "zod";

import { mfaStep } from "@/lib/server/mfa";

const body = z.union([z.object({ code: z.string().min(1) }), z.object({ recovery_code: z.string().min(1) })]);

/** Sign-in, step 2: a code from the authenticator, or a recovery code. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ status: 400, message: "Enter a code" }, { status: 400 });
  }
  return mfaStep(request, "auth/2fa/verify", parsed.data);
}
