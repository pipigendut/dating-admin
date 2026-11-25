/** Color helpers for an event's theme (primary and secondary, as #RRGGBB). */

const HEX = /^#?([0-9a-f]{6})$/i;

/** Normalizes "e11d48" or "#e11d48" to "#E11D48"; undefined when it is not a color. */
export function normalizeHex(value: string): string | undefined {
  const m = HEX.exec(value.trim());
  return m ? `#${m[1].toUpperCase()}` : undefined;
}

function luminance(hex: string): number {
  const n = normalizeHex(hex);
  if (!n) return 0;
  const channel = (i: number) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two colors, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const TEXT_LIGHT = "#FFFFFF";
export const TEXT_DARK = "#111827";

/** The text color (white or near-black) that reads best on a background. */
export function textOn(background: string): string {
  return contrast(background, TEXT_LIGHT) >= contrast(background, TEXT_DARK) ? TEXT_LIGHT : TEXT_DARK;
}

/** WCAG AA for normal text. */
export const READABLE = 4.5;

/** Problems with a pair of theme colors, for the admin to fix (empty when fine). */
export function themeWarnings(primary: string, secondary: string): string[] {
  const warnings: string[] = [];
  if (!normalizeHex(primary) || !normalizeHex(secondary)) return warnings;
  if (contrast(primary, textOn(primary)) < READABLE) {
    warnings.push("Text on the primary color will be hard to read. Pick a darker or lighter primary.");
  }
  if (contrast(secondary, textOn(secondary)) < READABLE) {
    warnings.push("Text on the secondary color will be hard to read.");
  }
  if (contrast(primary, secondary) < 1.5) {
    warnings.push("The two colors are too alike to tell apart. Make them differ more.");
  }
  return warnings;
}
