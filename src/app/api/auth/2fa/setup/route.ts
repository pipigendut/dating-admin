import { mfaStep } from "@/lib/server/mfa";

/** First sign-in: a new 2FA secret and its QR code. */
export async function POST(request: Request) {
  return mfaStep(request, "auth/2fa/setup", {});
}
