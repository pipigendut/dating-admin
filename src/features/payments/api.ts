"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { platformsPhrase } from "@/features/payments/format";
import { api, downloadFile, uploadFile, type Query } from "@/lib/api/client";
import type {
  Media,
  Order,
  OrderDetail,
  OrderFilters,
  Paginated,
  PaymentMethod,
  PaymentProvider,
  PaymentsReport,
  ReportQuery,
  ReportRow,
} from "@/lib/api/types";

export const paymentKeys = {
  all: ["payments"] as const,
  providers: ["payments", "providers"] as const,
  methods: ["payments", "methods"] as const,
  orders: (filters: OrderFilters) => ["payments", "orders", "list", filters] as const,
  order: (id: string) => ["payments", "orders", "detail", id] as const,
  report: (query: ReportQuery) => ["payments", "report", query] as const,
};

// ---- providers and methods --------------------------------------------------------

export function usePaymentProviders() {
  return useQuery({ queryKey: paymentKeys.providers, queryFn: () => api<PaymentProvider[]>("/payments/providers") });
}

/**
 * Switches a provider on or off. The API refuses (409) to switch on one that
 * is not configured, or off one that active methods use. It answers with
 * every provider.
 */
export function useSetPaymentProvider() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      api<PaymentProvider[]>(`/payments/providers/${id}`, { method: "PUT", body: { is_active } }),
    onSuccess: (providers, { is_active }) => {
      queryClient.setQueryData(paymentKeys.providers, providers);
      // Each method's options show whether their provider is active.
      void queryClient.invalidateQueries({ queryKey: paymentKeys.methods });
      toast.success(is_active ? "Provider switched on" : "Provider switched off");
    },
  });
}

export function usePaymentMethods() {
  return useQuery({ queryKey: paymentKeys.methods, queryFn: () => api<PaymentMethod[]>("/payments/methods") });
}

export interface MethodUpdate {
  id: string;
  /** One of the method's `supports`; required when switching it on. */
  provider_id: string | null;
  is_active: boolean;
}

/** The toast after saving `method`, which was `before`. */
export function methodSaved(method: PaymentMethod, before?: PaymentMethod): [string, { description: string }] {
  const provider = method.supports.find((s) => s.provider_id === method.provider_id)?.provider_name;
  if (before && before.is_active === method.is_active && before.provider_id !== method.provider_id) {
    return [`${method.name} now goes through ${provider}`, { description: "New payments go through it." }];
  }
  return method.is_active
    ? [`${method.name} is on`, { description: `Users can pay with it on ${platformsPhrase(method.platforms)}.` }]
    : [`${method.name} is off`, { description: "The app no longer offers it." }];
}

/**
 * Picks the provider of a method and switches it on or off. The API refuses
 * a provider that does not support the method (400), or one that is off or
 * not configured for an active method (409). It answers with every method.
 */
export function useSetPaymentMethod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: MethodUpdate) =>
      api<PaymentMethod[]>(`/payments/methods/${id}`, { method: "PUT", body }),
    onSuccess: (methods, { id }) => {
      const before = queryClient.getQueryData<PaymentMethod[]>(paymentKeys.methods)?.find((m) => m.id === id);
      queryClient.setQueryData(paymentKeys.methods, methods);
      // The providers count their active methods.
      void queryClient.invalidateQueries({ queryKey: paymentKeys.providers });
      const method = methods.find((m) => m.id === id);
      if (method) toast.success(...methodSaved(method, before));
    },
  });
}

export interface FeeUpdate {
  method_id: string;
  provider_id: string;
  /** In rupiah, zero or more. */
  fee_flat: number;
  /** 0 to below 100. */
  fee_percent: number;
}

/**
 * Sets what a provider charges for a method: the fee recorded on orders whose
 * provider does not report one. It answers with every method.
 */
export function useSetProviderFee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method_id, provider_id, ...body }: FeeUpdate) =>
      api<PaymentMethod[]>(`/payments/methods/${method_id}/providers/${provider_id}/fee`, { method: "PUT", body }),
    onSuccess: (methods) => {
      queryClient.setQueryData(paymentKeys.methods, methods);
      toast.success("Fee saved");
    },
  });
}

/**
 * Uploads `file` as the icon of `method` (the API deletes the one it
 * replaces), or removes the icon when `file` is null.
 */
export function useSetPaymentMethodIcon() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ method, file }: { method: PaymentMethod; file: File | null }) => {
      const icon = file ? await uploadFile<Media>(file, "payment_method_icon") : null;
      return api<PaymentMethod[]>(`/payments/methods/${method.id}/icon`, {
        method: "PUT",
        body: { media_id: icon?.id ?? null },
      });
    },
    onSuccess: (methods, { file }) => {
      queryClient.setQueryData(paymentKeys.methods, methods);
      toast.success(file ? "Icon saved" : "Icon removed");
    },
  });
}

// ---- orders ------------------------------------------------------------------------

/** The query of the CSV export: the list's filters, without paging (it exports every page). */
export function exportQuery(filters: OrderFilters): Query {
  const query: Query = { ...filters };
  delete query.page;
  delete query.page_size;
  return query;
}

export function useOrders(filters: OrderFilters) {
  return useQuery({
    queryKey: paymentKeys.orders(filters),
    queryFn: ({ signal }) => api<Paginated<Order>>("/payments/orders", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useOrder(id: string) {
  return useQuery({ queryKey: paymentKeys.order(id), queryFn: () => api<OrderDetail>(`/payments/orders/${id}`) });
}

/** Downloads every order matching the filters (all pages) as CSV. */
export function useExportOrders() {
  return useMutation({
    mutationFn: (filters: OrderFilters) => downloadFile("/payments/orders/export.csv", exportQuery(filters)),
  });
}

/**
 * The created-at bounds of the orders made from day `first` to day `last`
 * (YYYY-MM-DD, both included) in the browser's time zone: `to` is the start
 * of the day after `last`, since the API's `to` is exclusive.
 */
export function createdBetween(first?: string, last?: string): Pick<OrderFilters, "from" | "to"> {
  const start = (day: string, plus = 0) => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d + plus).toISOString();
  };
  return { from: first ? start(first) : undefined, to: last ? start(last, 1) : undefined };
}

// ---- report ------------------------------------------------------------------------

export function usePaymentsReport(query: ReportQuery) {
  return useQuery({
    queryKey: paymentKeys.report(query),
    queryFn: ({ signal }) => api<PaymentsReport>("/payments/report", { query: { ...query }, signal }),
    placeholderData: keepPreviousData,
  });
}

/** The currencies of the report, the one with the most gross first. */
export function reportCurrencies(report: PaymentsReport): string[] {
  return report.totals.toSorted((a, b) => b.gross - a.gross).map((r) => r.currency);
}

/** The rows of one currency: amounts are never added across currencies. */
export function inCurrency(rows: ReportRow[], currency: string): ReportRow[] {
  return rows.filter((r) => r.currency === currency);
}

/**
 * One row per day from `from` to `to` (YYYY-MM-DD, both included), zero on
 * days without sales or refunds, so a chart shows the gaps.
 */
export function dailyRows(rows: ReportRow[], currency: string, from: string, to: string): ReportRow[] {
  const byDay = new Map(inCurrency(rows, currency).map((r) => [r.key, r]));
  const out: ReportRow[] = [];
  const day = new Date(`${from}T00:00:00Z`);
  const last = new Date(`${to}T00:00:00Z`);
  for (; day <= last; day.setUTCDate(day.getUTCDate() + 1)) {
    const key = day.toISOString().slice(0, 10);
    out.push(
      byDay.get(key) ?? { key, label: key, currency, count: 0, gross: 0, fee: 0, net: 0, refund_count: 0, refunded: 0 },
    );
  }
  return out;
}
