import type { ConsumableItem, GrantedReward, Promotion, PromotionReward } from "@/lib/api/types";
import { formatDate, formatNumber } from "@/lib/format";

/** The items a promotion can give (the backend's consumable types). */
export const ITEMS: { value: ConsumableItem; one: string; many: string }[] = [
  { value: "boost", one: "Boost", many: "Boosts" },
  { value: "crush", one: "Crush", many: "Crushes" },
];

export function itemLabel(item: string, amount: number): string {
  const found = ITEMS.find((i) => i.value === item);
  if (!found) return `${formatNumber(amount)} × ${item}`;
  return `${formatNumber(amount)} ${amount === 1 ? found.one : found.many}`;
}

export function rewardLabel(r: PromotionReward): string {
  return r.kind === "subscription" ? `${r.plan_name} ${r.days}d` : itemLabel(r.item_type, r.amount);
}

export function grantedLabel(r: GrantedReward): string {
  if (r.kind === "consumable") return itemLabel(r.item_type, r.amount);
  return `${r.plan} ${r.days}d${r.until ? ` (to ${formatDate(r.until)})` : ""}`;
}

/** "20 Nov 2026 – 31 Dec 2026", "1 Nov 2026 – no end", "Until …" or "No end". */
export function periodLabel(
  p: Pick<Promotion, "starts_at" | "ends_at">,
  format: (iso?: string) => string = formatDate,
): string {
  const start = p.starts_at ? format(p.starts_at) : undefined;
  const end = p.ends_at ? format(p.ends_at) : undefined;
  if (start && end) return `${start} – ${end}`;
  if (start) return `${start} – no end`;
  if (end) return `Until ${end}`;
  return "No end";
}

/** "124 / 500", or "124" without a limit. */
export const usesLabel = (count: number, max: number | null) =>
  max === null ? formatNumber(count) : `${formatNumber(count)} / ${formatNumber(max)}`;

export function perUserLabel(max: number | null): string {
  if (max === null) return "No limit";
  return max === 1 ? "Once" : `Up to ${formatNumber(max)} times`;
}
