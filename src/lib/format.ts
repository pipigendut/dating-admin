import { format, formatDistanceToNow } from "date-fns";

export const formatDate = (iso?: string) => (iso ? format(new Date(iso), "d MMM yyyy") : "—");
export const formatDateTime = (iso?: string) => (iso ? format(new Date(iso), "d MMM yyyy, HH:mm") : "—");
export const formatRelative = (iso?: string) => (iso ? formatDistanceToNow(new Date(iso), { addSuffix: true }) : "—");

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const formatNumber = (n: number) => new Intl.NumberFormat().format(n);

export const formatMoney = (amount: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);

/** "verification_selfie" -> "Verification selfie" */
export const humanize = (key: string) => {
  const s = key.replace(/[_.]/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
