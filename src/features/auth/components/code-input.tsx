"use client";

import { Input } from "@/components/ui/input";

/** The 6-digit code from an authenticator app. */
export function CodeInput(props: React.ComponentProps<typeof Input>) {
  return (
    <Input
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="123456"
      className="font-mono tracking-widest"
      {...props}
    />
  );
}
