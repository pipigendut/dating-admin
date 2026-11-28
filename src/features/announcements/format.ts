import type { AnnouncementAudience, AnnouncementFrequency } from "@/lib/api/types";

export const EVENT_TARGET = "app://event/{id}";
export const EVENT_TARGET_PREFIX = "app://event/";

const FREQUENCIES: Record<AnnouncementFrequency, string> = {
  once: "Once",
  daily: "Once a day",
  every_open: "Every app open",
};

const AUDIENCES: Record<AnnouncementAudience, string> = {
  all: "Everyone",
  free: "Free users",
  premium: "Premium users",
  new_users: "New users",
};

const APP_TARGETS: Record<string, string> = {
  "app://events": "Events list",
  [EVENT_TARGET]: "An event",
  "app://plans": "Plans",
  "app://likes": "Likes",
  "app://redeem": "Redeem a code",
  "app://profile": "Own profile",
};

export const frequencyLabel = (f: AnnouncementFrequency) => FREQUENCIES[f];
export const audienceLabel = (a: AnnouncementAudience) => AUDIENCES[a];
/** The name of an app destination from /meta; one the dashboard does not know yet shows as is. */
export const appTargetLabel = (target: string) => APP_TARGETS[target] ?? target;
