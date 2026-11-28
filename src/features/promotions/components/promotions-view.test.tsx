// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import type { Promotion } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";

import { PromotionsView } from "./promotions-view";

vi.mock("@/lib/api/client", () => ({ api: vi.fn(), errorMessage: (e: Error) => e.message }));
const mockCan = vi.fn(() => true);
vi.mock("@/features/auth/api", () => ({ usePermission: () => mockCan() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/promotions",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const promotion = (extra: Partial<Promotion>): Promotion => ({
  id: crypto.randomUUID(),
  name: "Promo",
  description: "",
  trigger: "code",
  starts_at: null,
  ends_at: null,
  is_active: true,
  max_total: null,
  max_per_user: 1,
  status: "running",
  redemption_count: 0,
  code_count: 0,
  created_at: "2026-11-18T10:00:00Z",
  ...extra,
});

const items = [
  promotion({ name: "Welcome", trigger: "registration", redemption_count: 2318 }),
  promotion({
    name: "Swipee Holiday Gift",
    redemption_count: 124,
    max_total: 500,
    code_count: 205,
    starts_at: "2026-11-20T10:00:00Z",
    ends_at: "2026-12-31T10:00:00Z",
  }),
  promotion({ name: "Creator collab", status: "paused", is_active: false }),
  promotion({ name: "New Year 2027", status: "scheduled", max_total: 2000 }),
  promotion({ name: "Launch week", status: "ended", redemption_count: 3902 }),
];

describe("PromotionsView", () => {
  beforeEach(() => {
    vi.mocked(api).mockReset();
    mockCan.mockReturnValue(true);
    vi.mocked(api).mockResolvedValue({ items, page: 1, page_size: 20, total: items.length });
  });

  it("lists promotions with their trigger, status and counts", async () => {
    renderWithQuery(<PromotionsView />);
    const welcome = (await screen.findByRole("link", { name: "Welcome" })).closest("tr")!;
    expect(api).toHaveBeenCalledWith("/promotions", expect.objectContaining({ query: { page: 1, page_size: 20 } }));

    expect(within(welcome).getByText("Registration")).toBeInTheDocument();
    expect(within(welcome).getByText("Running")).toBeInTheDocument();
    expect(within(welcome).getByText("2,318")).toBeInTheDocument();
    expect(within(welcome).getByText("No end")).toBeInTheDocument();

    const holiday = screen.getByRole("link", { name: "Swipee Holiday Gift" }).closest("tr")!;
    expect(within(holiday).getByText("Code")).toBeInTheDocument();
    expect(within(holiday).getByText("124 / 500")).toBeInTheDocument();
    expect(within(holiday).getByText("205")).toBeInTheDocument();
    expect(within(holiday).getByText(/^20 Nov 2026 – 31 Dec 2026$/)).toBeInTheDocument();

    expect(screen.getByText("Paused")).toBeInTheDocument();
    expect(screen.getByText("Scheduled")).toBeInTheDocument();
    expect(screen.getByText("Ended")).toBeInTheDocument();
    expect(screen.getByText("0 / 2,000")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Launch week" })).toHaveAttribute("href", `/promotions/${items[4].id}`);
    expect(screen.getByRole("button", { name: "New promotion" })).toBeInTheDocument();
  });

  it("offers no New promotion without promotions.manage", async () => {
    mockCan.mockReturnValue(false);
    renderWithQuery(<PromotionsView />);
    await screen.findByRole("link", { name: "Welcome" });
    expect(screen.queryByRole("button", { name: "New promotion" })).not.toBeInTheDocument();
  });
});
