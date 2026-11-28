// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ApiError, api } from "@/lib/api/client";
import type { Plan, Product } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { ProductForm } from "./product-form";

vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  api: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const plans: Plan[] = [
  { id: "p2", name: "Premium", rank: 2, is_active: true, features: [] },
  { id: "p1", name: "Plus", rank: 1, is_active: true, features: [] },
];

const boosts: Product = {
  id: "prod-5",
  code: "boost_5",
  name: "5 Boosts",
  kind: "consumable",
  plan_id: null,
  days: null,
  item_type: "boost",
  amount: 5,
  price: 25000,
  currency: "IDR",
  apple_product_id: null,
  google_product_id: null,
  is_active: true,
  sort_order: 120,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function render(ui: React.ReactElement) {
  return renderWithQuery(
    <Dialog open>
      <DialogContent>
        <DialogTitle>Product</DialogTitle>
        {ui}
      </DialogContent>
    </Dialog>,
  );
}

async function choose(label: string, option: string) {
  fireEvent.keyDown(screen.getByRole("combobox", { name: label }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("option", { name: option }));
}

const lastCall = () => {
  const [path, init] = vi
    .mocked(api)
    .mock.calls.filter(([p]) => p !== "/plans")
    .at(-1)!;
  return { path, method: init?.method, body: init?.body };
};

describe("ProductForm", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.releasePointerCapture = vi.fn();
  });

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (path, init) =>
      path === "/plans" ? plans : { ...boosts, ...(init?.body as object) },
    );
  });

  it("creates a subscription product with only its kind's fields", async () => {
    const onDone = vi.fn();
    render(<ProductForm sortOrder={35} onDone={onDone} />);
    fill("Code", " Premium_3M ");
    fill("Name", "Premium, 3 months");
    await choose("Plan", "Premium");
    fill("Days", "90");
    fill("Price", "54000");
    fill("App Store ID", "premium_3m");

    fireEvent.click(screen.getByRole("button", { name: "Create product" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(lastCall()).toEqual({
      path: "/products",
      method: "POST",
      body: {
        code: "premium_3m",
        name: "Premium, 3 months",
        kind: "subscription",
        plan_id: "p2",
        days: 90,
        item_type: "",
        amount: 0,
        price: 54000,
        currency: "IDR",
        apple_product_id: "premium_3m",
        google_product_id: "",
        is_active: true,
        sort_order: 35,
      },
    });
  });

  it("refuses rupiah with cents and a product without a plan", async () => {
    render(<ProductForm onDone={vi.fn()} />);
    fill("Code", "premium_3m");
    fill("Name", "Premium, 3 months");
    fill("Price", "54000.50");
    fireEvent.click(screen.getByRole("button", { name: "Create product" }));

    expect(await screen.findByText("Whole rupiah, zero or more")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Plan" })).toHaveAttribute("aria-invalid", "true");
    expect(lastCall).toThrow();
  });

  it("shows a taken code on the code field", async () => {
    vi.mocked(api).mockImplementation(async (path) => {
      if (path === "/plans") return plans;
      throw new ApiError(409, "the code or a store product ID is already used by another product");
    });
    render(<ProductForm onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("radio", { name: /Boosts or Crushes/ }));
    fill("Code", "boost_5");
    fill("Name", "5 Boosts");
    fill("Amount", "5");
    fill("Price", "25000");
    fireEvent.click(screen.getByRole("button", { name: "Create product" }));

    expect(
      await screen.findByText("The code or a store product ID is already used by another product."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Code")).toHaveAttribute("aria-invalid", "true");
  });

  it("locks the code and kind of a product, and sends them unchanged", async () => {
    const onDone = vi.fn();
    render(<ProductForm product={boosts} onDone={onDone} />);

    expect(screen.getByLabelText("Code")).toBeDisabled();
    expect(screen.getByLabelText("Code")).toHaveValue("boost_5");
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Boosts or Crushes/ })).toBeChecked();
    expect(screen.getByLabelText("App Store ID")).toHaveAttribute("placeholder", "Not sold there");

    fill("Name", "5 Boosts (sale)");
    fill("Price", "20000");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(lastCall()).toMatchObject({
      path: "/products/prod-5",
      method: "PUT",
      body: {
        code: "boost_5",
        kind: "consumable",
        item_type: "boost",
        amount: 5,
        name: "5 Boosts (sale)",
        price: 20000,
      },
    });
  });
});
