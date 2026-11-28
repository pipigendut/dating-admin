import { describe, expect, it } from "vitest";

import { hasFilters, ordersHref, readSearch, toOrderFilters } from "./order-filters";

const from = (qs: string) => {
  const params = new URLSearchParams(qs);
  return readSearch((k) => params.get(k) ?? undefined);
};

describe("order filters in the URL", () => {
  it("reads the filters it knows", () => {
    expect(
      from(
        "status=paid&platform=ios&product_id=p1&method_id=m1&provider_id=v1&user_id=u1&number=SWP-1&from=2026-11-01&to=2026-11-28",
      ),
    ).toEqual({
      status: "paid",
      platform: "ios",
      product_id: "p1",
      method_id: "m1",
      provider_id: "v1",
      user_id: "u1",
      number: "SWP-1",
      from: "2026-11-01",
      to: "2026-11-28",
    });
  });

  it("leaves out values that are not valid", () => {
    const search = from("status=lost&platform=windows&from=yesterday&to=2026-13&number=%20%20&page=3");
    expect(hasFilters(search)).toBe(false);
  });

  it("asks the API for one page, the last day included", () => {
    const filters = toOrderFilters(from("status=refunded&from=2026-11-01&to=2026-11-28"), 2);
    expect(filters).toEqual({
      status: "refunded",
      number: undefined,
      product_id: undefined,
      method_id: undefined,
      provider_id: undefined,
      platform: undefined,
      user_id: undefined,
      from: new Date(2026, 10, 1).toISOString(),
      to: new Date(2026, 10, 29).toISOString(),
      page: 2,
      page_size: 20,
    });
  });

  it("links to the list with the same filters", () => {
    expect(ordersHref({ user_id: "u1" })).toBe("/orders?user_id=u1");
    expect(ordersHref({ from: "2026-11-01", to: "2026-11-28" })).toBe("/orders?from=2026-11-01&to=2026-11-28");
    expect(ordersHref({})).toBe("/orders");
    const search = { status: "paid", product_id: "p1", from: "2026-11-01" } as const;
    expect(from(ordersHref(search).split("?")[1])).toMatchObject(search);
  });
});
