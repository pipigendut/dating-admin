import { describe, expect, it } from "vitest";

import type { Product } from "@/lib/api/types";

import { toProductInput } from "./api";

const base = {
  id: "p1",
  price: 25000,
  currency: "IDR",
  is_active: true,
  sort_order: 120,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

describe("toProductInput", () => {
  it("gives a subscription product's plan and days, and blanks for the rest", () => {
    const product: Product = {
      ...base,
      code: "premium_1m",
      name: "Premium, 1 month",
      kind: "subscription",
      plan_id: "plan-2",
      plan_name: "Premium",
      days: 30,
      item_type: null,
      amount: null,
      apple_product_id: "premium_1m",
      google_product_id: null,
    };
    expect(toProductInput(product)).toEqual({
      code: "premium_1m",
      name: "Premium, 1 month",
      kind: "subscription",
      plan_id: "plan-2",
      days: 30,
      item_type: "",
      amount: 0,
      price: 25000,
      currency: "IDR",
      apple_product_id: "premium_1m",
      google_product_id: "",
      is_active: true,
      sort_order: 120,
    });
  });

  it("gives a consumable product's item and amount", () => {
    const product: Product = {
      ...base,
      code: "boost_5",
      name: "5 Boosts",
      kind: "consumable",
      plan_id: null,
      days: null,
      item_type: "boost",
      amount: 5,
      apple_product_id: null,
      google_product_id: null,
    };
    expect(toProductInput(product)).toMatchObject({ plan_id: null, days: 0, item_type: "boost", amount: 5 });
  });
});
