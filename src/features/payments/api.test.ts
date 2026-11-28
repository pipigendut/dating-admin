// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, toSearch, uploadFile } from "@/lib/api/client";
import type { PaymentMethod, PaymentsReport, ReportRow } from "@/lib/api/types";

import {
  createdBetween,
  dailyRows,
  exportQuery,
  inCurrency,
  methodSaved,
  paymentKeys,
  reportCurrencies,
  useSetPaymentMethodIcon,
} from "./api";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
  uploadFile: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const row = (key: string, currency: string, gross: number): ReportRow => ({
  key,
  label: key,
  currency,
  count: 1,
  gross,
  fee: 0,
  net: gross,
  refund_count: 0,
  refunded: 0,
});

describe("order filters", () => {
  it("send only the set filters", () => {
    expect(toSearch({ status: "paid", platform: undefined, number: "", page: 2, page_size: 20 })).toBe(
      "?status=paid&page=2&page_size=20",
    );
  });

  it("export every page of the filtered orders", () => {
    const query = exportQuery({ status: "refunded", provider_id: "p1", page: 3, page_size: 20 });
    expect(query).toEqual({ status: "refunded", provider_id: "p1" });
    expect(toSearch(query)).toBe("?status=refunded&provider_id=p1");
  });

  it("turn local days into created-at bounds, the last day included", () => {
    const { from, to } = createdBetween("2026-11-01", "2026-11-28");
    expect(from).toBe(new Date(2026, 10, 1).toISOString());
    // The API's `to` is exclusive: the start of the next day.
    expect(to).toBe(new Date(2026, 10, 29).toISOString());
    expect(createdBetween("2026-12-31", "2026-12-31").to).toBe(new Date(2027, 0, 1).toISOString());
    expect(createdBetween(undefined, undefined)).toEqual({ from: undefined, to: undefined });
  });
});

describe("report", () => {
  const report = {
    totals: [row("", "USD", 30), row("", "IDR", 2_000_000)],
  } as PaymentsReport;

  it("lists its currencies, the largest first", () => {
    expect(reportCurrencies(report)).toEqual(["IDR", "USD"]);
  });

  it("keeps the rows of one currency", () => {
    expect(inCurrency([row("web", "IDR", 1), row("web", "USD", 2)], "USD")).toEqual([row("web", "USD", 2)]);
  });

  it("fills the days without sales, across a month end", () => {
    const days = dailyRows(
      [row("2026-11-29", "IDR", 5), row("2026-12-01", "IDR", 7), row("2026-11-30", "USD", 9)],
      "IDR",
      "2026-11-29",
      "2026-12-01",
    );
    expect(days.map((d) => [d.key, d.gross])).toEqual([
      ["2026-11-29", 5],
      ["2026-11-30", 0],
      ["2026-12-01", 7],
    ]);
    expect(days[1].currency).toBe("IDR");
  });
});

describe("useSetPaymentMethodIcon", () => {
  const method = {
    id: "m1",
    provider_id: "prov",
    is_active: true,
    icon_url: null,
  } as PaymentMethod;

  let client: QueryClient;
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);

  beforeEach(() => {
    client = new QueryClient();
    vi.mocked(api).mockResolvedValue([{ ...method, icon_url: "https://cdn/x.png" }]);
  });

  it("uploads the file and sets it as the icon", async () => {
    vi.mocked(uploadFile).mockResolvedValue({ id: "media-1" });
    const { result } = renderHook(() => useSetPaymentMethodIcon(), { wrapper });
    const file = new File(["png"], "qris.png", { type: "image/png" });
    await act(() => result.current.mutateAsync({ method, file }));

    expect(uploadFile).toHaveBeenCalledWith(file, "payment_method_icon");
    expect(api).toHaveBeenCalledWith("/payments/methods/m1/icon", { method: "PUT", body: { media_id: "media-1" } });
    await waitFor(() => expect(client.getQueryData(paymentKeys.methods)).toHaveLength(1));
  });

  it("removes the icon with null", async () => {
    const { result } = renderHook(() => useSetPaymentMethodIcon(), { wrapper });
    await act(() => result.current.mutateAsync({ method, file: null }));

    expect(uploadFile).not.toHaveBeenCalled();
    expect(api).toHaveBeenCalledWith("/payments/methods/m1/icon", { method: "PUT", body: { media_id: null } });
  });
});

describe("methodSaved", () => {
  const qris = {
    id: "m1",
    name: "QRIS",
    platforms: ["web"],
    is_active: true,
    provider_id: "mid",
    supports: [
      { provider_id: "mid", provider_name: "Midtrans" },
      { provider_id: "xen", provider_name: "Xendit" },
    ],
  } as PaymentMethod;

  it("says a method is on, and where", () => {
    expect(methodSaved(qris, { ...qris, is_active: false })).toEqual([
      "QRIS is on",
      { description: "Users can pay with it on the web." },
    ]);
    expect(methodSaved({ ...qris, platforms: ["ios", "android"] })[1].description).toBe(
      "Users can pay with it on iOS and Android.",
    );
  });

  it("says a method is off", () => {
    expect(methodSaved({ ...qris, is_active: false }, qris)[0]).toBe("QRIS is off");
  });

  it("names the new provider", () => {
    expect(methodSaved({ ...qris, provider_id: "xen" }, qris)[0]).toBe("QRIS now goes through Xendit");
  });
});
