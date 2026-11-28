// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { PromoCode, PromotionDetail as Detail, PromotionRedemption } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { PromotionDetail } from "./promotion-detail";

vi.mock("@/lib/api/client", () => ({
  api: vi.fn(),
  errorMessage: (e: Error) => e.message,
  ApiError: class extends Error {
    constructor(
      readonly status: number,
      message: string,
    ) {
      super(message);
    }
  },
}));
const mockCan = vi.fn(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: () => mockCan() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const code = (value: string, extra: Partial<PromoCode> = {}): PromoCode => ({
  id: `code-${value}`,
  code: value,
  max_redemptions: null,
  is_active: true,
  redemption_count: 0,
  created_at: "2026-11-18T10:00:00Z",
  ...extra,
});

const promotion: Detail = {
  id: "promo-1",
  name: "Swipee Holiday Gift",
  description: "A month of everything, on us.",
  trigger: "code",
  starts_at: "2026-11-20T10:00:00Z",
  ends_at: null,
  is_active: true,
  max_total: 500,
  max_per_user: 1,
  status: "running",
  redemption_count: 124,
  code_count: 3,
  created_at: "2026-11-18T10:14:00Z",
  rewards: [
    { kind: "subscription", plan_id: "p3", plan_name: "Ultimate", days: 30 },
    { kind: "consumable", item_type: "crush", amount: 10 },
    { kind: "consumable", item_type: "boost", amount: 3 },
  ],
  codes: [
    code("SWIPEE2026", { max_redemptions: 500, redemption_count: 112 }),
    code("HOL-3VNA", { max_redemptions: 1, redemption_count: 1 }),
    code("HOL-Q2WE", { max_redemptions: 1, is_active: false }),
  ],
};

const redemption: PromotionRedemption = {
  id: "r1",
  user_id: "user-1",
  user_name: "Ayu Lestari",
  code: "SWIPEE2026",
  rewards: [
    { kind: "subscription", plan: "Ultimate", days: 30, until: "2026-12-28T10:00:00Z" },
    { kind: "consumable", item_type: "crush", amount: 10 },
  ],
  created_at: "2026-11-28T07:02:00Z",
};

function serve(p: Detail = promotion) {
  vi.mocked(api).mockImplementation(async (path: string, init) => {
    if (path === "/promotions/promo-1") return p;
    if (path === "/promotions/promo-1/redemptions") return { items: [redemption], page: 1, page_size: 20, total: 1 };
    if (path === "/promotions/promo-1/codes")
      return Array.from({ length: 12 }, (_, i) => code(`KOL-${String(i).padStart(4, "A")}`, { max_redemptions: 1 }));
    if (path.startsWith("/promotions/promo-1/codes/")) {
      const current = p.codes.find((c) => path.endsWith(c.id))!;
      return { ...current, ...(init?.body as object) };
    }
    throw new Error(`unexpected ${path}`);
  });
}

describe("PromotionDetail", () => {
  beforeEach(() => {
    // Radix measures controls with it; jsdom lacks it.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.mocked(api).mockReset();
    mockCan.mockReturnValue(true);
  });

  it("shows the terms, rewards, codes and redemptions", async () => {
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);

    expect(await screen.findByText("A month of everything, on us.")).toBeInTheDocument();
    expect(screen.getByText("124 of 500")).toBeInTheDocument();
    expect(screen.getByText("Once")).toBeInTheDocument();
    expect(screen.getByText("3 codes · 2 active")).toBeInTheDocument();

    const rewards = within(screen.getByRole("list", { name: "Rewards" }));
    expect(rewards.getByText("Ultimate")).toBeInTheDocument();
    expect(rewards.getByText("30 days")).toBeInTheDocument();
    expect(rewards.getByText("10 Crushes")).toBeInTheDocument();
    expect(rewards.getByText("3 Boosts")).toBeInTheDocument();

    const swipee = screen.getByText("SWIPEE2026", { selector: "span" }).closest("tr")!;
    expect(within(swipee).getByText("112 / 500")).toBeInTheDocument();
    const usedUp = screen.getByText("HOL-3VNA").closest("tr")!;
    expect(within(usedUp).getByText("Used up")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "HOL-Q2WE active" })).not.toBeChecked();

    const user = await screen.findByRole("link", { name: /Ayu Lestari/ });
    expect(user).toHaveAttribute("href", "/users/user-1");
    expect(screen.getByText("Ultimate 30d (to 28 Dec 2026) · 10 Crushes")).toBeInTheDocument();

    for (const name of ["Edit", "Pause", "Add code", "Generate codes"])
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });

  it("hides every manage action without promotions.manage", async () => {
    mockCan.mockReturnValue(false);
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);
    await screen.findByText("A month of everything, on us.");

    for (const name of ["Edit", "Pause", "Resume", "Add code", "Generate codes", /Edit limit/])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    for (const s of screen.getAllByRole("switch")) expect(s).toBeDisabled();
  });

  it("has no codes card for a registration promotion, and offers Resume when paused", async () => {
    serve({ ...promotion, trigger: "registration", codes: [], is_active: false, status: "paused" });
    renderWithQuery(<PromotionDetail id="promo-1" />);
    await screen.findByText("A month of everything, on us.");
    expect(screen.queryByText("Codes")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });

  it("pauses by saving the promotion with is_active false", async () => {
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Pause" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Pause" }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/promotions/promo-1", {
        method: "PUT",
        body: {
          name: promotion.name,
          description: promotion.description,
          trigger: "code",
          starts_at: promotion.starts_at,
          ends_at: null,
          is_active: false,
          max_total: 500,
          max_per_user: 1,
          rewards: [
            { kind: "subscription", plan_id: "p3", days: 30 },
            { kind: "consumable", item_type: "crush", amount: 10 },
            { kind: "consumable", item_type: "boost", amount: 3 },
          ],
        },
      }),
    );
  });

  it("toggles a code with a PATCH of both fields", async () => {
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);
    fireEvent.click(await screen.findByRole("switch", { name: "SWIPEE2026 active" }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/promotions/promo-1/codes/code-SWIPEE2026", {
        method: "PATCH",
        body: { is_active: false, max_redemptions: 500 },
      }),
    );
    await waitFor(() => expect(screen.getByRole("switch", { name: "SWIPEE2026 active" })).not.toBeChecked());

    fireEvent.click(screen.getByRole("switch", { name: "HOL-Q2WE active" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/promotions/promo-1/codes/code-HOL-Q2WE", {
        method: "PATCH",
        body: { is_active: true, max_redemptions: 1 },
      }),
    );
  });

  it("sets a code's limit, keeping its active state, and clears it to no limit", async () => {
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit limit of SWIPEE2026" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Max uses"), { target: { value: "" } });
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/promotions/promo-1/codes/code-SWIPEE2026", {
        method: "PATCH",
        body: { is_active: true, max_redemptions: null },
      }),
    );
  });

  it("generates codes and shows them for copying", async () => {
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Generate codes" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("How many"), { target: { value: "12" } });
    fireEvent.change(dialog.getByLabelText("Prefix"), { target: { value: "kol-" } });
    expect(dialog.getByText("KOL-7KQ9XM2P")).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Generate 12 codes" }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/promotions/promo-1/codes", {
        method: "POST",
        body: { count: 12, length: 8, prefix: "KOL-", max_redemptions: 1 },
      }),
    );
    expect(await dialog.findByText("12 codes generated")).toBeInTheDocument();
    expect(dialog.getByText("Each can be used once. They are also listed in the Codes table.")).toBeInTheDocument();
    const list = within(dialog.getByRole("list", { name: "Generated codes" }));
    expect(list.getByText("KOL-AAA0")).toBeInTheDocument();
    expect(list.getByText("and 2 more")).toBeInTheDocument();

    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    fireEvent.click(dialog.getByRole("button", { name: "Copy all" }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0]).toEqual([
      Array.from({ length: 12 }, (_, i) => `KOL-${String(i).padStart(4, "A")}`).join("\n"),
    ]);
  });

  it("adds a custom code in capitals and shows a taken code on the field", async () => {
    serve();
    renderWithQuery(<PromotionDetail id="promo-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Add code" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Code"), { target: { value: "holiday kirana" } });
    fireEvent.change(dialog.getByLabelText("Max uses"), { target: { value: "50" } });

    const { ApiError } = await import("@/lib/api/client");
    vi.mocked(api).mockRejectedValueOnce(
      new ApiError(409, "validation failed: the code HOLIDAYKIRANA is already used"),
    );
    fireEvent.click(dialog.getByRole("button", { name: "Add code" }));

    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("/promotions/promo-1/codes", {
        method: "POST",
        body: { code: "HOLIDAYKIRANA", max_redemptions: 50 },
      }),
    );
    expect(await dialog.findByText("This code already exists.")).toBeInTheDocument();
  });
});
