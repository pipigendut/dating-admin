import { describe, expect, it } from "vitest";

import { feeLabel, feeOn, feeSchema, parseDecimal, toFee } from "./fee";

describe("feeLabel", () => {
  it.each([
    [0, 0.7, "0,7%"],
    [4000, 0, "Rp 4.000"],
    [2000, 2.9, "2,9% + Rp 2.000"],
    [0, 0, "No fee"],
  ])("Rp %d + %d%% -> %s", (flat, percent, label) => expect(feeLabel(flat, percent)).toBe(label));
});

it("feeOn takes the percentage of the amount plus the flat part", () => {
  expect(feeOn(20_000, 0, 0.7)).toBe(140);
  expect(feeOn(240_000, 2000, 2.9)).toBe(8960);
  expect(feeOn(15_000, 0, 0.63)).toBe(94.5);
});

it("parseDecimal reads a comma or a dot", () => {
  expect(parseDecimal("0,7")).toBe(0.7);
  expect(parseDecimal(" 2.9 ")).toBe(2.9);
  expect(parseDecimal("15")).toBe(15);
  for (const bad of ["", "-1", "1e2", "abc", "1,2,3"]) expect(parseDecimal(bad)).toBeNaN();
});

describe("feeSchema", () => {
  const check = (fee_flat: string, fee_percent: string) => {
    const r = feeSchema.safeParse({ provider_id: "p1", fee_flat, fee_percent });
    return r.success ? "ok" : r.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`);
  };

  it("takes whole rupiah and a percentage from 0 to below 100", () => {
    expect(check("4000", "0")).toBe("ok");
    expect(check("4.000", "0,7")).toBe("ok");
    expect(check("0", "99,99")).toBe("ok");
    expect(check("1.234.567", "2.9")).toBe("ok");
  });

  it("refuses negative, fractional or malformed rupiah", () => {
    for (const bad of ["-1", "4000,5", "4000.50", "", "4.00", "Rp 4000", "1234567890123"])
      expect(check(bad, "0")).toEqual(["fee_flat: Whole rupiah, zero or more"]);
  });

  it("refuses 100% or more, negatives and more than two decimals", () => {
    expect(check("0", "100")).toEqual(["fee_percent: From 0 to below 100"]);
    expect(check("0", "-0,5")).toEqual(["fee_percent: From 0 to below 100"]);
    expect(check("0", "")).toEqual(["fee_percent: From 0 to below 100"]);
    expect(check("0", "0,705")).toEqual(["fee_percent: At most two decimals"]);
  });

  it("needs a provider", () => {
    expect(feeSchema.safeParse({ provider_id: "", fee_flat: "0", fee_percent: "0" }).success).toBe(false);
  });
});

it("toFee turns the inputs into the request body", () => {
  expect(toFee({ provider_id: "p1", fee_flat: "4.000", fee_percent: "0,7" })).toEqual({
    fee_flat: 4000,
    fee_percent: 0.7,
  });
  expect(toFee({ provider_id: "p1", fee_flat: " 2000 ", fee_percent: "2.9" })).toEqual({
    fee_flat: 2000,
    fee_percent: 2.9,
  });
});
