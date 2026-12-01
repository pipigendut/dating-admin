// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Order } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { OrdersView } from "./orders-view";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
  downloadFile: vi.fn(),
}));
const mockCan = vi.fn<(permission: string) => boolean>(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: (p: string) => mockCan(p) }));
const replace = vi.fn();
let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/orders",
  useSearchParams: () => search,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const order = (extra: Partial<Order>): Order => ({
  id: "o1",
  number: "SWP-20261127-F5G7HJ",
  user_id: "7c1d8e42-0000-0000-0000-00000000009a",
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
  provider_ref: null,
  store_original_ref: null,
  is_renewal: false,
  environment: "sandbox",
  expires_at: null,
  paid_at: "2026-11-27T11:41:00Z",
  refunded_at: "2026-11-28T03:02:00Z",
  failure_reason: null,
  created_at: "2026-11-27T11:30:00Z",
  ...extra,
});

const items = [
  order({}),
  order({
    id: "o2",
    number: "SWP-2",
    user_name: "Rina",
    user_email: null,
    user_id: "3f9a1c2e-1111",
    status: "pending",
    paid_at: null,
  }),
];

describe("OrdersView", () => {
  beforeEach(() => {
    search = new URLSearchParams();
    mockCan.mockImplementation(() => true);
    replace.mockReset();
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (path) => {
      if (path === "/payments/methods") return [{ id: "m1", code: "va_bri", name: "BRI Virtual Account" }];
      if (path === "/payments/providers") return [{ id: "v1", code: "midtrans", name: "Midtrans" }];
      if (path === "/products") return [];
      return { items, page: 1, page_size: 20, total: 2 };
    });
  });

  it("shows who ordered, what, for how much and how", async () => {
    renderWithQuery(<OrdersView />);
    const row = (await screen.findByRole("link", { name: "SWP-20261127-F5G7HJ" })).closest("tr")!;
    expect(screen.getByRole("link", { name: "SWP-20261127-F5G7HJ" })).toHaveAttribute("href", "/orders/o1");
    expect(within(row).getByRole("link", { name: "Maya Kusuma" })).toHaveAttribute(
      "href",
      `/users/${items[0].user_id}`,
    );
    expect(within(row).getByText("maya@example.com")).toBeInTheDocument();
    expect(within(row).getByText(/^Rp\s20\.000$/)).toBeInTheDocument();
    expect(within(row).getByText("BRI Virtual Account")).toBeInTheDocument();
    expect(within(row).getByText("Midtrans")).toBeInTheDocument();
    expect(within(row).getByText("Refunded")).toBeInTheDocument();

    const rina = screen.getByRole("link", { name: "Rina" }).closest("tr")!;
    expect(within(rina).getByText("3f9a1c2e…")).toBeInTheDocument();
  });

  it("sends the URL's filters, the last day included, and exports them without paging", async () => {
    search = new URLSearchParams("status=refunded&user_id=u1&from=2026-11-01&to=2026-11-28&page=2");
    renderWithQuery(<OrdersView />);
    await screen.findByRole("link", { name: "SWP-2" });
    expect(api).toHaveBeenCalledWith(
      "/payments/orders",
      expect.objectContaining({
        query: expect.objectContaining({
          status: "refunded",
          user_id: "u1",
          from: new Date(2026, 10, 1).toISOString(),
          to: new Date(2026, 10, 29).toISOString(),
          page: 2,
          page_size: 20,
        }),
      }),
    );
    expect(screen.getByRole("button", { name: "Clear user filter" })).toBeInTheDocument();

    const { downloadFile } = await import("@/lib/api/client");
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(
        "/payments/orders/export.csv",
        expect.not.objectContaining({ page: expect.anything() }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(replace).toHaveBeenLastCalledWith("/orders", { scroll: false });
  });

  it("has no product filter without subscriptions.view", async () => {
    mockCan.mockImplementation((p) => p !== "subscriptions.view");
    renderWithQuery(<OrdersView />);
    await screen.findByRole("link", { name: "SWP-2" });
    expect(screen.queryByRole("combobox", { name: "Product" })).not.toBeInTheDocument();
    expect(api).not.toHaveBeenCalledWith("/products", expect.anything());
  });
});
