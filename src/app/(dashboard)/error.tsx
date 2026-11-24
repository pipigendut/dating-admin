"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Shown when a dashboard page throws while rendering. */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <AlertTriangle className="text-destructive size-10" />
      <h1 className="text-lg font-semibold">This page failed to load</h1>
      <p className="text-muted-foreground max-w-md text-sm">{error.message || "An unexpected error occurred."}</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
