import { z } from "zod";

/** A limit input: a whole number from 1, or empty for no limit (null). */
export const limit = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1), "A whole number from 1, or empty")
  .transform((v) => (v === "" ? null : Number(v)));

export const toLimitInput = (max: number | null) => (max === null ? "" : String(max));
