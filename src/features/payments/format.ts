import { format } from "date-fns";

import type { MethodGroup, Platform, ProductSnapshot } from "@/lib/api/types";
import { itemLabel } from "@/features/promotions/format";

export const PLATFORMS: { value: Platform; label: string }[] = [
  { value: "web", label: "Web" },
  { value: "ios", label: "iOS" },
  { value: "android", label: "Android" },
];

export const platformLabel = (p: string) => PLATFORMS.find((x) => x.value === p)?.label ?? p;

/** "the web", "iOS and Android": where a method can be used, in a sentence. */
export function platformsPhrase(platforms: Platform[]): string {
  const labels = platforms.map((p) => (p === "web" ? "the web" : platformLabel(p)));
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}` : (labels[0] ?? "no platform");
}

export const METHOD_GROUPS: { value: MethodGroup; label: string; one: string }[] = [
  { value: "qris", label: "QRIS", one: "QRIS" },
  { value: "ewallet", label: "E-wallets", one: "e-wallet" },
  { value: "va", label: "Virtual accounts", one: "virtual account" },
  { value: "card", label: "Cards", one: "card" },
  { value: "store", label: "Stores", one: "store" },
];

/** "e-wallet": the group's own icon, shown in the app when a method has none. */
export const groupOne = (g: MethodGroup) => METHOD_GROUPS.find((x) => x.value === g)?.one ?? g;

/** "30 days of Premium", "5 Boosts": what an order's product gave. */
export function givesLabel(p: Pick<ProductSnapshot, "kind" | "plan_name" | "days" | "item_type" | "amount">): string {
  if (p.kind === "subscription") return `${p.days ?? 0} days${p.plan_name ? ` of ${p.plan_name}` : ""}`;
  return p.item_type ? itemLabel(p.item_type, p.amount ?? 0) : "—";
}

/** "SWP-…" numbers stay whole; user and other IDs show their first block. */
export const shortId = (id: string) => `${id.slice(0, 8)}…`;

/** "28 Nov, 21:14" this year, "28 Nov 2025, 21:14" before: the list's compact time. */
export function shortDateTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  return format(d, d.getFullYear() === now.getFullYear() ? "d MMM, HH:mm" : "d MMM yyyy, HH:mm");
}

/** "27 Nov 2026, 18:30:11": when a provider's notification came. */
export const formatSeconds = (iso: string) => format(new Date(iso), "d MMM yyyy, HH:mm:ss");
