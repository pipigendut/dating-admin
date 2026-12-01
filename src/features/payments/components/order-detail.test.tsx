// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { OrderDetail as Detail } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { OrderDetail } from "./order-detail";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const order: Detail = {
  id: "o1",
  number: "SWP-20261127-F5G7HJ",
  user_id: "u1",
  user_name: "Maya Kusuma",
  user_email: "maya@example.com",
  product_id: "prod-1",
  product: { code: "premium_1m", name: "Premium, 1 month", kind: "subscription", plan_name: "Premium", days: 30 },
  amount: 20000,
  credit: 0,
  credit_order_id: null,
  days: null,
  currency: "IDR",
  fee: 4000,
  net: 16000,
  method: "va_bri",
  provider: "midtrans",
  platform: "web",
  status: "refunded",
  provider_ref: "9f3c1d0a-6b7e",
  store_original_ref: null,
  is_renewal: false,
  environment: "sandbox",
  expires_at: "2026-11-28T11:30:00Z",
  paid_at: "2026-11-27T11:41:00Z",
  refunded_at: "2026-11-28T03:02:00Z",
  failure_reason: null,
  created_at: "2026-11-27T11:30:00Z",
  checkout: { bank: "bri", va_number: "887360812345678" },
  events: [
    {
      id: "e2",
      received_at: "2026-11-27T11:41:09Z",
      external_id: "9f3c1d0a-6b7e",
      event_type: "settlement",
      payload: { transaction_status: "settlement" },
      processed_at: null,
      error: "Already paid: a repeat of an earlier notification.",
    },
    {
      id: "e1",
      received_at: "2026-11-27T11:41:04Z",
      external_id: "9f3c1d0a-6b7e",
      event_type: "settlement",
      payload: { transaction_status: "settlement" },
      processed_at: "2026-11-27T11:41:05Z",
      error: null,
    },
  ],
};

describe("OrderDetail", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (path) => {
      if (path === "/payments/methods") return [{ code: "va_bri", name: "BRI Virtual Account" }];
      if (path === "/payments/providers") return [{ code: "midtrans", name: "Midtrans" }];
      return order;
    });
  });

  it("shows the order, its user, checkout and events", async () => {
    renderWithQuery(<OrderDetail id="o1" />);
    expect(await screen.findByText("SWP-20261127-F5G7HJ")).toBeInTheDocument();
    expect(screen.getByText("Sandbox")).toBeInTheDocument();
    expect(screen.getByText(/Premium, 1 month · Rp\s20\.000 · BRI Virtual Account via Midtrans/)).toBeInTheDocument();
    expect(screen.getByText(/The refund was made at Midtrans/)).toBeInTheDocument();
    expect(screen.getByText("· 30 days of Premium")).toBeInTheDocument();
    expect(screen.getByText(/^Rp\s4\.000/).parentElement).toHaveTextContent("(20%)");

    expect(screen.getByRole("link", { name: "Maya Kusuma" })).toHaveAttribute("href", "/users/u1");
    expect(screen.getByText("maya@example.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Their orders" })).toHaveAttribute("href", "/orders?user_id=u1");
    expect(screen.getByText("BRI")).toBeInTheDocument();
    expect(screen.getByText("887360812345678")).toBeInTheDocument();

    const events = screen.getAllByRole("listitem");
    expect(events.map((e) => within(e).queryByText(/processed|changed nothing/)?.textContent)).toEqual([
      undefined,
      expect.stringMatching(/· processed$/),
      expect.stringMatching(/· changed nothing$/),
    ]);
    expect(screen.getByText("Already paid: a repeat of an earlier notification.")).toBeInTheDocument();
  });

  it("shows an upgrade's credit and the days it gives", async () => {
    vi.mocked(api).mockImplementation(async (path) => {
      if (path === "/payments/methods") return [{ code: "va_bri", name: "BRI Virtual Account" }];
      if (path === "/payments/providers") return [{ code: "midtrans", name: "Midtrans" }];
      return { ...order, amount: 10000, credit: 10000, credit_order_id: "o0", days: 30 };
    });
    renderWithQuery(<OrderDetail id="o1" />);
    expect(await screen.findByText("Upgrade credit")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "from the replaced pass" })).toHaveAttribute("href", "/orders/o0");
    expect(screen.getByText("30 days, starting when paid")).toBeInTheDocument();
  });
});
