import { z } from "zod";

import { mfaStep } from "@/lib/server/mfa";

const body = z.object({ code: z.string().min(1) });

/** First sign-in: confirm 2FA with a code. Signs in and returns the recovery codes. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ status: 400, message: "Enter the 6-digit code" }, { status: 400 });
  }
  return mfaStep(request, "auth/2fa/activate", parsed.data);
}
