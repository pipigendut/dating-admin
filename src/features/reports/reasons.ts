import type { ReportReason } from "@/lib/api/types";

export const REASON_LABELS: Record<ReportReason, string> = {
  fake_profile: "Fake profile",
  inappropriate_content: "Inappropriate content",
  harassment: "Harassment",
  scam: "Scam or spam",
  underage: "Underage",
  other: "Other",
};

/** Reasons that put someone at risk; the queue highlights them. */
export const URGENT_REASONS: ReadonlySet<ReportReason> = new Set(["underage", "harassment"]);
