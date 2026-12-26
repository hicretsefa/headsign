// gtfs time is weird on purpose: a bus at 1:10am on friday night is written as "25:10:00" on friday.
// and times are counted from "noon minus 12 hours", not midnight, so the two DST days a year dont break.

const TZ = "America/Toronto";

const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function local(unix: number) {
  const p: Record<string, string> = {};
  for (const x of parts.formatToParts(unix * 1000)) p[x.type] = x.value;
  return p;
}

/** 20261228 for whatever day it is in toronto at that moment */
export function ymd(unix: number): string {
  const p = local(unix);
  return p.year + p.month + p.day;
}

export function clock(unix: number): string {
  const p = local(unix);
  return `${p.hour}:${p.minute}`;
}

export function hourOf(unix: number): number {
  return Number(local(unix).hour);
}

export function addDays(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8) + n, 12));
  return d.toISOString().slice(0, 10).replaceAll("-", "");
}

const startCache = new Map<string, number>();

/** unix seconds that gtfs time 00:00:00 means on that service day */
export function serviceStart(day: string): number {
  const hit = startCache.get(day);
  if (hit !== undefined) return hit;
  // 17:00 utc is 12:00 or 13:00 in toronto depending on dst, so ask and correct
  const guess = Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8), 17) / 1000;
  const noon = guess - (Number(local(guess).hour) - 12) * 3600;
  const start = noon - 12 * 3600;
  startCache.set(day, start);
  return start;
}

/** "25:10:00" -> 90600 */
export function parseGtfsTime(s: string): number {
  const a = s.indexOf(":");
  const b = s.indexOf(":", a + 1);
  return +s.slice(0, a) * 3600 + +s.slice(a + 1, b) * 60 + +s.slice(b + 1);
}

/** seconds into the service day -> "14:05" (wraps after midnight) */
export function hhmm(sec: number): string {
  const m = Math.floor(sec / 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
