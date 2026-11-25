import { describe, expect, it } from "vitest";

import { contrast, normalizeHex, TEXT_DARK, TEXT_LIGHT, textOn, themeWarnings } from "./colors";

describe("event theme colors", () => {
  it("normalizes hex colors", () => {
    expect(normalizeHex("e11d48")).toBe("#E11D48");
    expect(normalizeHex(" #fdf2f8 ")).toBe("#FDF2F8");
    expect(normalizeHex("red")).toBeUndefined();
    expect(normalizeHex("#fff")).toBeUndefined();
  });

  it("computes WCAG contrast", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  it("picks readable text", () => {
    expect(textOn("#7C3AED")).toBe(TEXT_LIGHT);
    expect(textOn("#FDE68A")).toBe(TEXT_DARK);
  });

  it("warns about hard-to-read or alike colors, and not about a good pair", () => {
    expect(themeWarnings("#E11D48", "#FDF2F8")).toEqual([]);
    expect(themeWarnings("#7C3AED", "#7E3AF0")).toHaveLength(1);
    expect(themeWarnings("#7C3AED", "#7E3AF0")[0]).toMatch(/too alike/);
    // Mid grey: neither white nor dark text reaches 4.5:1 on it.
    expect(contrast("#808080", textOn("#808080"))).toBeLessThan(4.5);
    expect(themeWarnings("#808080", "#FFFFFF")).toEqual([expect.stringMatching(/primary/)]);
  });
});
