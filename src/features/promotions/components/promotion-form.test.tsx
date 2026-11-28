// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Plan, PromotionDetail } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { PromotionForm } from "./promotion-form";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const plan = (id: string, name: string, rank: number): Plan => ({
  id,
  name,
  rank,
  is_active: true,
  prices: [],
  features: [],
});
const plans = [plan("p3", "Ultimate", 3), plan("p1", "Plus", 1), plan("p2", "Premium", 2)];

const promotion: PromotionDetail = {
  id: "promo-1",
  name: "Swipee Holiday Gift",
  description: "A month of everything",
  trigger: "code",
  starts_at: "2026-11-20T00:00:00Z",
  ends_at: null,
  is_active: true,
  max_total: 500,
  max_per_user: null,
  status: "running",
  redemption_count: 124,
  code_count: 2,
  created_at: "2026-11-18T10:14:00Z",
  rewards: [
    { kind: "subscription", plan_id: "p3", plan_name: "Ultimate", days: 30 },
    { kind: "consumable", item_type: "crush", amount: 10 },
  ],
  codes: [],
};

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** Opens a Radix select by keyboard and clicks an option. */
async function choose(label: string, option: string) {
  fireEvent.keyDown(screen.getByRole("combobox", { name: label }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(screen.getByRole("combobox", { name: label })).toHaveTextContent(option));
}

function lastBody() {
  const [path, init] = vi.mocked(api).mock.calls.at(-1)!;
  return { path, method: init?.method, body: init?.body as Record<string, unknown> };
}

describe("PromotionForm", () => {
  beforeAll(() => {
    // Radix uses these, which jsdom lacks.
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
    push.mockReset();
    vi.mocked(api).mockReset();
    vi.mocked(api).mockImplementation(async (path, init) => {
      if (path === "/plans") return plans;
      return { ...promotion, id: "promo-new", ...(init?.body as object) };
    });
  });

  it("creates a code promotion with a subscription and an item reward", async () => {
    const onDone = vi.fn();
    renderWithQuery(<PromotionForm onDone={onDone} />);

    fill("Name", "  Coffee Date Week ");
    fill("Starts", "2026-12-01T00:00");
    fill("Max redemptions", "2000");
    await choose("Plan, reward 1", "Premium");
    fill("Days, reward 1", "14");

    fireEvent.click(screen.getByRole("button", { name: "Add reward" }));
    await choose("Item, reward 2", "Crushes");
    fill("Amount, reward 2", "5");

    fireEvent.click(screen.getByRole("button", { name: "Create promotion" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const { path, method, body } = lastBody();
    expect(path).toBe("/promotions");
    expect(method).toBe("POST");
    expect(body).toEqual({
      name: "Coffee Date Week",
      description: "",
      trigger: "code",
      starts_at: new Date("2026-12-01T00:00").toISOString(),
      ends_at: null,
      is_active: true,
      max_total: 2000,
      max_per_user: 1,
      rewards: [
        { kind: "subscription", plan_id: "p2", days: 14 },
        { kind: "consumable", item_type: "crush", amount: 5 },
      ],
    });
    expect(push).toHaveBeenCalledWith("/promotions/promo-new");
  });

  it("turns a row into an item reward and gives a registration promotion without limits", async () => {
    renderWithQuery(<PromotionForm onDone={vi.fn()} />);
    fill("Name", "Welcome");
    fireEvent.click(screen.getByRole("radio", { name: /Registration/ }));
    fill("Max per user", "");
    await choose("Kind, reward 1", "Item");
    await choose("Item, reward 1", "Boosts");
    fill("Amount, reward 1", "3");

    fireEvent.click(screen.getByRole("button", { name: "Create promotion" }));
    await waitFor(() => expect(lastBody().path).toBe("/promotions"));
    expect(lastBody().body).toMatchObject({
      trigger: "registration",
      max_total: null,
      max_per_user: null,
      rewards: [{ kind: "consumable", item_type: "boost", amount: 3 }],
    });
  });

  it("checks the rewards before sending", async () => {
    renderWithQuery(<PromotionForm onDone={vi.fn()} />);
    fill("Name", "Gift");
    fill("Days, reward 1", "0");
    fireEvent.click(screen.getByRole("button", { name: "Create promotion" }));
    expect(await screen.findByText("Pick a plan")).toBeInTheDocument();
    expect(screen.getByText("A whole number from 1 to 3650")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove reward 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Create promotion" }));
    expect(await screen.findByText("Add at least one reward")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalledWith("/promotions", expect.anything());
  });

  it("edits with the trigger locked and sends the rewards as a whole", async () => {
    const onDone = vi.fn();
    renderWithQuery(<PromotionForm promotion={promotion} onDone={onDone} />);

    expect(screen.getByRole("radio", { name: /Code/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Registration/ })).toBeDisabled();
    expect(screen.getByText("The trigger cannot change after creating.")).toBeInTheDocument();
    expect(screen.getByLabelText("Max redemptions")).toHaveValue(500);
    expect(screen.getByLabelText("Max per user")).toHaveValue(null);

    fill("Amount, reward 2", "12");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const { path, method, body } = lastBody();
    expect(path).toBe("/promotions/promo-1");
    expect(method).toBe("PUT");
    expect(body).toMatchObject({
      trigger: "code",
      starts_at: "2026-11-20T00:00:00.000Z",
      max_total: 500,
      max_per_user: null,
      rewards: [
        { kind: "subscription", plan_id: "p3", days: 30 },
        { kind: "consumable", item_type: "crush", amount: 12 },
      ],
    });
    expect(push).not.toHaveBeenCalled();
  });
});
