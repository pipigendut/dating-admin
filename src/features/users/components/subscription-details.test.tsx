// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SubscriptionDetails } from "./user-detail";

const base = {
  plan_id: "p1",
  plan_name: "Ultimate",
  started_at: "2026-12-01T03:00:00Z",
  expired_at: "2027-01-09T03:00:00Z",
  is_active: true,
  source: "paid" as const,
  renews: false,
  carried_days: 0,
};

describe("SubscriptionDetails", () => {
  it("shows a store subscription with days carried past its period", () => {
    render(
      <SubscriptionDetails
        sub={{ ...base, order_id: "o1", store: "ios", renews: true, carried_days: 10, period_ends_at: "2026-12-30T03:00:00Z" }}
      />,
    );
    expect(screen.getByText(/^App Store/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "order" }).getAttribute("href")).toBe("/orders/o1");
    expect(screen.getByText("Renews")).toBeTruthy();
    expect(screen.getByText("+10 after the store period")).toBeTruthy();
    expect(screen.getByText("On")).toBeTruthy();
  });

  it("shows a web pass, a promo and the reminder", () => {
    const { rerender } = render(<SubscriptionDetails sub={{ ...base, reminded_for: "2027-01-09T03:00:00Z" }} />);
    expect(screen.getByText("Web pass")).toBeTruthy();
    expect(screen.getByText("None")).toBeTruthy();
    expect(screen.getByText(/^of the end on/)).toBeTruthy();
    expect(screen.queryByText("Carried days")).toBeNull();
    rerender(<SubscriptionDetails sub={{ ...base, source: "promo" }} />);
    expect(screen.getByText("Promo code")).toBeTruthy();
  });
});
