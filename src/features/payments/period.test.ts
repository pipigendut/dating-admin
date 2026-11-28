import { describe, expect, it } from "vitest";

import { periodRange, presetOf, presetPeriod, timeZones, utcOffset } from "./period";

describe("report periods", () => {
  const today = new Date(2026, 10, 28, 15, 0);

  it("counts presets back from today, today included", () => {
    expect(presetPeriod("7d", today)).toEqual({ from: "2026-11-22", to: "2026-11-28" });
    expect(presetPeriod("30d", today)).toEqual({ from: "2026-10-30", to: "2026-11-28" });
    expect(presetPeriod("month", today)).toEqual({ from: "2026-11-01", to: "2026-11-28" });
    expect(presetPeriod("last_month", today)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(presetPeriod("last_month", new Date(2027, 0, 5))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("knows which preset a period is", () => {
    expect(presetOf({ from: "2026-11-01", to: "2026-11-28" }, today)).toBe("month");
    expect(presetOf({ from: "2026-11-02", to: "2026-11-28" }, today)).toBeUndefined();
  });

  it("labels a period", () => {
    expect(periodRange({ from: "2026-11-01", to: "2026-11-28" })).toBe("1 Nov – 28 Nov 2026");
    expect(periodRange({ from: "2026-12-28", to: "2027-01-03" })).toBe("28 Dec 2026 – 3 Jan 2027");
    expect(periodRange({ from: "2026-11-05", to: "2026-11-05" })).toBe("5 Nov 2026");
  });
});

describe("time zones", () => {
  it("shows the offset", () => {
    expect(utcOffset("Asia/Jakarta")).toBe("UTC+7");
    expect(utcOffset("Asia/Jayapura")).toBe("UTC+9");
    expect(utcOffset("UTC")).toBe("UTC");
  });

  it("offers the browser's zone first, without repeats", () => {
    expect(timeZones("Asia/Jakarta")).toEqual(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "UTC"]);
    expect(timeZones("Europe/Paris")[0]).toBe("Europe/Paris");
  });
});
