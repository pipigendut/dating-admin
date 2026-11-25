import { Badge } from "@/components/ui/badge";
import type { EventStatus, ReportStatus, UserStatus, VerificationStatus } from "@/lib/api/types";

const tones = {
  green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  amber: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  red: "bg-red-500/10 text-red-700 dark:text-red-400",
  gray: "bg-muted text-muted-foreground",
} as const;

export function ToneBadge({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return (
    <Badge variant="secondary" className={tones[tone]}>
      {children}
    </Badge>
  );
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const tone = status === "active" ? "green" : status === "banned" ? "red" : "gray";
  return <ToneBadge tone={tone}>{status}</ToneBadge>;
}

export function VerificationStatusBadge({ status }: { status: VerificationStatus }) {
  const tone = status === "approved" ? "green" : status === "rejected" ? "red" : "amber";
  return <ToneBadge tone={tone}>{status}</ToneBadge>;
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const tone = status === "open" ? "amber" : status === "actioned" ? "red" : "gray";
  return <ToneBadge tone={tone}>{status}</ToneBadge>;
}

const EVENT_TONES: Record<EventStatus, keyof typeof tones> = {
  draft: "gray",
  published: "amber",
  ongoing: "green",
  ended: "gray",
  cancelled: "red",
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <ToneBadge tone={EVENT_TONES[status]}>{status}</ToneBadge>;
}
