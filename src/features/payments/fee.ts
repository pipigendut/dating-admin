import { z } from "zod";

import { formatMoney, formatPercent } from "@/lib/format";

/** Flat fees are in rupiah, like the prices. */
export const FEE_CURRENCY = "IDR";

/** "0,7%", "Rp 4.000", "2,9% + Rp 2.000", or "No fee". */
export function feeLabel(flat: number, percent: number): string {
  const parts = [percent > 0 && formatPercent(percent), flat > 0 && formatMoney(flat, FEE_CURRENCY)].filter(Boolean);
  return parts.length ? parts.join(" + ") : "No fee";
}

/** What the provider takes from an order of `amount`, as the backend records it (rounded to cents). */
export function feeOn(amount: number, flat: number, percent: number): number {
  return Math.round((flat + (amount * percent) / 100) * 100) / 100;
}

/** "0,7" and "0.7" alike: admins type either. NaN for anything that is not a plain number. */
export function parseDecimal(input: string): number {
  const s = input.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

/** "4000" or "4.000" (dots group thousands, as in Rp 4.000). */
const WHOLE_RUPIAH = /^(\d+|\d{1,3}(\.\d{3})+)$/;

export const feeSchema = z.object({
  provider_id: z.string().min(1, "Pick a provider"),
  fee_flat: z
    .string()
    .trim()
    .refine((s) => WHOLE_RUPIAH.test(s) && s.replace(/\./g, "").length <= 12, "Whole rupiah, zero or more"),
  fee_percent: z
    .string()
    .trim()
    .refine((s) => {
      const n = parseDecimal(s);
      return n >= 0 && n < 100;
    }, "From 0 to below 100")
    .refine((s) => !/[.,]\d{3,}$/.test(s), "At most two decimals"),
});
export type FeeValues = z.input<typeof feeSchema>;

/** The request body for the form's values: "4.000" is four thousand rupiah, "0,7" is 0.7%. */
export function toFee(v: FeeValues): { fee_flat: number; fee_percent: number } {
  return { fee_flat: Number(v.fee_flat.trim().replace(/\./g, "")), fee_percent: parseDecimal(v.fee_percent) };
}
