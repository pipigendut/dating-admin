import { format, formatDistanceToNow } from "date-fns";

/**
 * The backend sends Go's zero time (0001-01-01) for dates that were never set,
 * e.g. the last activity of a user who has not used the app yet.
 */
function toDate(iso?: string): Date | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) || date.getFullYear() < 1971 ? undefined : date;
}

export const formatDate = (iso?: string) => {
  const date = toDate(iso);
  return date ? format(date, "d MMM yyyy") : "—";
};
export const formatDateTime = (iso?: string) => {
  const date = toDate(iso);
  return date ? format(date, "d MMM yyyy, HH:mm") : "—";
};
export const formatRelative = (iso?: string) => {
  const date = toDate(iso);
  return date ? formatDistanceToNow(date, { addSuffix: true }) : "—";
};

/** "2026-12-01T19:00" in the browser's time zone, for <input type="datetime-local">. */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const formatNumber = (n: number) => new Intl.NumberFormat().format(n);

/**
 * Currencies priced in whole units, though ISO 4217 gives them cents: nobody
 * pays Rp 20.000,50.
 */
const wholeUnits = new Set(["IDR"]);

/** "Rp 20,000", "$9.99": an amount in its currency's symbol and usual precision. */
export function formatMoney(amount: number, currency: string): string {
  const digits = wholeUnits.has(currency) ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {};
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    ...digits,
  }).format(amount);
}

/** "verification_selfie" -> "Verification selfie" */
export const humanize = (key: string) => {
  const s = key.replace(/[_.]/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** "20 Nov 2026 – 31 Dec 2026", "1 Nov 2026 – no end", "Until …" or "No end". */
export function periodLabel(
  p: { starts_at: string | null; ends_at: string | null },
  show: (iso?: string) => string = formatDate,
): string {
  const start = p.starts_at ? show(p.starts_at) : undefined;
  const end = p.ends_at ? show(p.ends_at) : undefined;
  if (start && end) return `${start} – ${end}`;
  if (start) return `${start} – no end`;
  if (end) return `Until ${end}`;
  return "No end";
}
