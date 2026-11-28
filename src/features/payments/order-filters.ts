import { createdBetween } from "@/features/payments/api";
import type { OrderFilters, OrderStatus, Platform } from "@/lib/api/types";

export const ORDER_STATUSES: OrderStatus[] = ["pending", "paid", "failed", "expired", "canceled", "refunded"];
const PLATFORMS: Platform[] = ["web", "ios", "android"];

export const PAGE_SIZE = 20;

/**
 * The filters of the orders list as the URL holds them: IDs, an exact order
 * number, and the first and last day created (YYYY-MM-DD, local time).
 */
export interface OrderSearch {
  number?: string;
  status?: OrderStatus;
  product_id?: string;
  method_id?: string;
  provider_id?: string;
  platform?: Platform;
  user_id?: string;
  from?: string;
  to?: string;
}

export const SEARCH_KEYS = [
  "number",
  "status",
  "product_id",
  "method_id",
  "provider_id",
  "platform",
  "user_id",
  "from",
  "to",
] as const satisfies (keyof OrderSearch)[];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const oneOf = <T extends string>(values: readonly T[], v: string | undefined): T | undefined =>
  values.includes(v as T) ? (v as T) : undefined;

/** The filters in `get`'s URL; values that are not valid are left out. */
export function readSearch(get: (key: string) => string | undefined): OrderSearch {
  const day = (key: string) => {
    const v = get(key);
    return v && DAY.test(v) ? v : undefined;
  };
  return {
    number: get("number")?.trim() || undefined,
    status: oneOf(ORDER_STATUSES, get("status")),
    product_id: get("product_id") || undefined,
    method_id: get("method_id") || undefined,
    provider_id: get("provider_id") || undefined,
    platform: oneOf(PLATFORMS, get("platform")),
    user_id: get("user_id") || undefined,
    from: day("from"),
    to: day("to"),
  };
}

/** The API's query for one page of the orders matching `search`. */
export function toOrderFilters(search: OrderSearch, page: number): OrderFilters {
  const { from, to, ...rest } = search;
  return { ...rest, ...createdBetween(from, to), page, page_size: PAGE_SIZE };
}

export const hasFilters = (search: OrderSearch) => SEARCH_KEYS.some((k) => search[k] !== undefined);

/** "/orders?from=…&to=…": the orders list filtered by `search`. */
export function ordersHref(search: OrderSearch): string {
  const params = new URLSearchParams();
  for (const key of SEARCH_KEYS) {
    const v = search[key];
    if (v) params.set(key, v);
  }
  const qs = params.toString();
  return qs ? `/orders?${qs}` : "/orders";
}
