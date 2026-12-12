/*
 * Dashboard date ranges. Days are calendar days in Yangon time; a range is
 * [from 00:00, to 24:00) in Asia/Yangon (UTC+06:30, no DST).
 */

export const TZ = "Asia/Yangon";
const OFFSET_MS = 6.5 * 3_600_000;
const DAY = 86_400_000;

export const PRESETS = ["today", "7d", "30d", "90d", "month"] as const;
export type Preset = (typeof PRESETS)[number] | "custom";

export const presetLabel: Record<Preset, string> = {
  today: "ယနေ့",
  "7d": "၇ ရက်",
  "30d": "၃၀ ရက်",
  "90d": "၉၀ ရက်",
  month: "ဒီလ",
  custom: "ရက်ရွေးမယ်",
};

export type DateRange = {
  preset: Preset;
  from: string; // YYYY-MM-DD (Yangon)
  to: string; // YYYY-MM-DD (Yangon), inclusive
};

/** Today's date in Yangon as YYYY-MM-DD. */
export function todayYmd(now = Date.now()) {
  return new Date(now + OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(ymd: string, n: number) {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY) + 1;
}

/** Start of a Yangon day as a UTC instant. */
export function startOf(ymd: string) {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) - OFFSET_MS);
}

const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Read ?range=30d or ?from=YYYY-MM-DD&to=YYYY-MM-DD. Defaults to 30 days. */
export function parseRange(params: { range?: string | string[]; from?: string | string[]; to?: string | string[] }): DateRange {
  const today = todayYmd();
  const from = Array.isArray(params.from) ? params.from[0] : params.from;
  const to = Array.isArray(params.to) ? params.to[0] : params.to;
  if (isYmd(from) && isYmd(to)) {
    const [a, b] = from <= to ? [from, to] : [to, from];
    const end = b > today ? today : b;
    // Cap custom ranges at a year so the charts stay readable.
    const start = daysBetween(a, end) > 366 ? addDays(end, -365) : a;
    return { preset: "custom", from: start, to: end };
  }
  const p = (Array.isArray(params.range) ? params.range[0] : params.range) as Preset;
  switch (p) {
    case "today":
      return { preset: p, from: today, to: today };
    case "7d":
      return { preset: p, from: addDays(today, -6), to: today };
    case "90d":
      return { preset: p, from: addDays(today, -89), to: today };
    case "month":
      return { preset: p, from: `${today.slice(0, 8)}01`, to: today };
    default:
      return { preset: "30d", from: addDays(today, -29), to: today };
  }
}

/** The equally long range just before this one, for comparisons. */
export function previousRange(r: DateRange) {
  const len = daysBetween(r.from, r.to);
  return { from: addDays(r.from, -len), to: addDays(r.from, -1) };
}

export function fmtYmd(ymd: string, withYear = false) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );
}
