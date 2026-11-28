import { describe, expect, it } from "vitest";

import { formatBytes, formatDate, formatDateTime, formatRelative, humanize, toLocalInput } from "./format";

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
