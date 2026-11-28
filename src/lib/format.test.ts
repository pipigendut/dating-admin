import { describe, expect, it } from "vitest";

import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRelative,
  humanize,
  toLocalInput,
} from "./format";

describe("dates", () => {
  it("shows a dash for dates that were never set (Go's zero time)", () => {
    for (const fn of [formatDate, formatDateTime, formatRelative]) {
      expect(fn("0001-01-01T00:00:00Z")).toBe("—");
      expect(fn(undefined)).toBe("—");
      expect(fn("not a date")).toBe("—");
    }
  });

  it("formats real dates", () => {
    expect(formatDate("2026-03-05T10:00:00Z")).toBe("5 Mar 2026");
  });

  it("formats times for datetime inputs in local time", () => {
    const iso = new Date(2026, 11, 5, 19, 0).toISOString();
    expect(toLocalInput(iso)).toBe("2026-12-05T19:00");
    expect(toLocalInput(undefined)).toBe("");
    expect(toLocalInput(null)).toBe("");
  });
});

describe("formatBytes", () => {
  it.each([
    [512, "512 B"],
    [2048, "2.0 KB"],
    [5 * 1024 * 1024, "5.0 MB"],
  ])("%d bytes -> %s", (bytes, label) => expect(formatBytes(bytes)).toBe(label));
});

it("humanize turns keys into labels", () => {
  expect(humanize("verification_selfie")).toBe("Verification selfie");
  expect(humanize("users.manage")).toBe("Users manage");
});

describe("formatMoney", () => {
  it.each([
    [20000, "IDR", "Rp\u00a020.000"],
    [240000.4, "IDR", "Rp\u00a0240.000"],
    [78965000, "IDR", "Rp\u00a078.965.000"],
    [0, "IDR", "Rp\u00a00"],
    [9.99, "USD", "$9,99"],
    [10, "USD", "$10,00"],
    [1234.5, "EUR", "€1.234,50"],
    [1500, "JPY", "¥1.500"],
  ])("%d %s -> %s", (amount, currency, label) => expect(formatMoney(amount, currency)).toBe(label));
});

describe("formatPercent", () => {
  it.each([
    [0.7, "0,7%"],
    [2, "2%"],
    [2.95, "2,95%"],
    [15, "15%"],
  ])("%d -> %s", (percent, label) => expect(formatPercent(percent)).toBe(label));
});

describe("formatNumber", () => {
  it("groups the Indonesian way, like money", () => {
    expect(formatNumber(3306)).toBe("3.306");
    expect(formatNumber(1234567)).toBe("1.234.567");
  });
});
