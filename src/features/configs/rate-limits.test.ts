import { describe, expect, it } from "vitest";

import { formatWindow, overridesOf } from "@/features/configs/components/rate-limits";
import type { RateLimit } from "@/lib/api/types";

const limit = (scope: string, max: number, window: number): RateLimit => ({
  scope,
  per: "user",
  default_max: max,
  default_window_seconds: window,
  max,
  window_seconds: window,
  overridden: false,
});

describe("formatWindow", () => {
  it("uses the largest whole unit", () => {
    expect(formatWindow(10)).toBe("10 s");
    expect(formatWindow(60)).toBe("1 min");
    expect(formatWindow(900)).toBe("15 min");
    expect(formatWindow(3600)).toBe("1 hour");
    expect(formatWindow(21600)).toBe("6 hours");
    expect(formatWindow(86400)).toBe("1 day");
    expect(formatWindow(90)).toBe("90 s");
  });
});

describe("overridesOf", () => {
  const limits = [limit("swipe", 60, 60), limit("report", 10, 3600)];

  it("keeps only what differs from the default", () => {
    expect(overridesOf(limits, { swipe: { max: "60", window: 60 }, report: { max: "10", window: 3600 } })).toEqual({});
    expect(overridesOf(limits, { swipe: { max: "100", window: 60 }, report: { max: "10", window: 86400 } })).toEqual({
      swipe: { max: 100 },
      report: { max: 10, window_seconds: 86400 },
    });
  });

  it("refuses a maximum that is not a whole number from 1", () => {
    for (const bad of ["0", "-3", "1.5", "", "abc", "2000000"]) {
      expect(overridesOf(limits, { swipe: { max: bad, window: 60 }, report: { max: "10", window: 3600 } })).toMatch(
        /^swipe: the maximum must be/,
      );
    }
  });
});
