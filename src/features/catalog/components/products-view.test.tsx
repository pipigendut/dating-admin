// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "@/lib/api/client";
import type { Plan, Product } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { ProductsView } from "./products-view";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
}));
const mockCan = vi.fn<(permission: string) => boolean>(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: (p: string) => mockCan(p) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const plans: Plan[] = [
  { id: "p2", name: "Premium", rank: 2, is_active: true, features: [] },
  { id: "p1", name: "Plus", rank: 1, is_active: true, features: [] },
];

let n = 0;
const product = (extra: Partial<Product>): Product => ({
  id: `prod-${++n}`,
  code: "x",
  name: "X",
  kind: "subscription",
  plan_id: null,
  days: null,
  item_type: null,
  amount: null,
  price: 0,
  currency: "IDR",
  apple_product_id: null,
  google_product_id: null,
  is_active: true,
  sort_order: 0,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
  ...extra,
});

const products = [
  product({
    code: "premium_1m",
    name: "Premium, 1 month",
    plan_id: "p2",
    plan_name: "Premium",
    days: 30,
    price: 20000,
    sort_order: 20,
    apple_product_id: "premium_1m",
  }),
  product({
    code: "premium_1w",
    name: "Premium, 1 week",
    plan_id: "p2",
    plan_name: "Premium",
    days: 7,
    price: 6000,
    sort_order: 10,
    is_active: false,
  }),
  product({ code: "plus_1m", name: "Plus, 1 month", plan_id: "p1", plan_name: "Plus", days: 30, price: 10000 }),
  product({ code: "crush_3", name: "3 Crushes", kind: "consumable", item_type: "crush", amount: 3, price: 15000 }),
  product({ code: "boost_5", name: "5 Boosts", kind: "consumable", item_type: "boost", amount: 5, price: 25000 }),
];

const rowNames = (table: HTMLElement) =>
  within(table)
    .getAllByRole("row")
    .slice(1)
    .map((r) => r.textContent);

describe("ProductsView", () => {
  beforeEach(() => {
    mockCan.mockImplementation(() => true);
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (path, init) => {
      if (path === "/plans") return plans;
      if (path === "/products") return products;
      if (init?.method === "DELETE") throw new ApiError(409, "this product has orders; switch it off instead");
      return { ...products[0], ...(init?.body as object) };
    });
  });

  it("groups subscriptions by plan rank and packs by item, in sort order", async () => {
    renderWithQuery(<ProductsView />);
    await screen.findByText("Premium, 1 month");
    const [subs, packs] = screen.getAllByRole("table");

    const subRows = rowNames(subs);
    expect(subRows[0]).toBe("Plus · rank 1");
    expect(subRows[2]).toBe("Premium · rank 2");
    expect(subRows[3]).toMatch(/^Premium, 1 week/);
    expect(subRows[4]).toMatch(/^Premium, 1 month/);
    expect(within(subs).getByText(/^Rp\s20\.000$/)).toBeInTheDocument();
    expect(within(subs).getAllByText("premium_1m")).toHaveLength(2);
    expect(within(subs).getByRole("switch", { name: "Premium, 1 week on sale" })).not.toBeChecked();

    const packRows = rowNames(packs);
    expect(packRows[0]).toBe("Boosts");
    expect(packRows[1]).toMatch(/^5 Boostsboost_55 BoostsRp\s25\.000/);
    expect(packRows[2]).toBe("Crushes");
    expect(packRows[3]).toMatch(/^3 Crushescrush_3/);
  });

  it("switches a product off from the list, sending the rest unchanged", async () => {
    renderWithQuery(<ProductsView />);
    fireEvent.click(await screen.findByRole("switch", { name: "Premium, 1 month on sale" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        `/products/${products[0].id}`,
        expect.objectContaining({
          method: "PUT",
          body: expect.objectContaining({ code: "premium_1m", kind: "subscription", is_active: false, price: 20000 }),
        }),
      ),
    );
  });

  it("offers to switch off a product that cannot be deleted", async () => {
    renderWithQuery(<ProductsView />);
    fireEvent.pointerDown(await screen.findByRole("button", { name: "More for 5 Boosts" }), {
      button: 0,
      ctrlKey: false,
    });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));

    expect(await screen.findByText("5 Boosts cannot be deleted")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Switch off" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        `/products/${products[4].id}`,
        expect.objectContaining({ method: "PUT", body: expect.objectContaining({ is_active: false }) }),
      ),
    );
  });

  it("is read-only without subscriptions.manage", async () => {
    mockCan.mockImplementation((p) => p !== "subscriptions.manage");
    renderWithQuery(<ProductsView />);
    expect(await screen.findByRole("switch", { name: "Premium, 1 month on sale" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "New product" })).not.toBeInTheDocument();
  });
});
