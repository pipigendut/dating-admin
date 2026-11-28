/** A day as YYYY-MM-DD, in the browser's time zone. */
export function dayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface Period {
  /** First and last day, both included. */
  from: string;
  to: string;
}

export type PresetKey = "7d" | "30d" | "month" | "last_month";

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "month", label: "This month" },
  { key: "last_month", label: "Last month" },
];

/** The days of a preset, counted back from `today`. */
export function presetPeriod(key: PresetKey, today: Date): Period {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();
  switch (key) {
    case "7d":
      return { from: dayOf(new Date(y, m, d - 6)), to: dayOf(today) };
    case "30d":
      return { from: dayOf(new Date(y, m, d - 29)), to: dayOf(today) };
    case "month":
      return { from: dayOf(new Date(y, m, 1)), to: dayOf(today) };
    case "last_month":
      return { from: dayOf(new Date(y, m - 1, 1)), to: dayOf(new Date(y, m, 0)) };
  }
}

/** The preset that gives exactly `period` today, if one does. */
export function presetOf(period: Period, today: Date): PresetKey | undefined {
  return PRESETS.find((p) => {
    const q = presetPeriod(p.key, today);
    return q.from === period.from && q.to === period.to;
  })?.key;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1 Nov – 28 Nov 2026", "28 Dec 2026 – 3 Jan 2027", "5 Nov 2026". */
export function periodRange({ from, to }: Period): string {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const last = `${td} ${MONTHS[tm - 1]} ${ty}`;
  if (from === to) return last;
  return `${fd} ${MONTHS[fm - 1]}${fy === ty ? "" : ` ${fy}`} – ${last}`;
}

/** "UTC+7", "UTC+5:30", "UTC": a zone's offset at `at`. */
export function utcOffset(timeZone: string, at = new Date()): string {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const offset = (name ?? "GMT").replace("GMT", "UTC");
  return offset === "UTC+0" ? "UTC" : offset;
}

/** The zones the report offers: the browser's, Indonesia's three, and UTC. */
export function timeZones(browser: string): string[] {
  return [...new Set([browser, "Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "UTC"])];
}
