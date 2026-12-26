import type { AgencyId } from "./campuses.ts";
import { AGENCIES } from "./campuses.ts";
import type { Live } from "./realtime/feeds.ts";
import { addDays, serviceStart, ymd } from "./time.ts";
import type { Board, BoardData, BoardRow, Departure } from "./types.ts";

const MIN = 60;

/** first row at or after `sec`. rows are sorted by departure */
function from(rows: BoardRow[], sec: number): number {
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] < sec) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export type LiveMap = Partial<Record<AgencyId, Live | null>>;

export function assemble(
  data: BoardData,
  live: LiveMap,
  now: number,
  opt: { limit?: number; ahead?: number } = {},
): Omit<Board, "feeds"> {
  const limit = opt.limit ?? 40;
  const ahead = opt.ahead ?? 3 * 3600;
  const today = ymd(now);
  const out: Departure[] = [];

  const collect = (day: string, a: number, b: number) => {
    const start = serviceStart(day);
    for (const service of data.dates[day] ?? []) {
      const rows = data.services[service];
      for (let i = from(rows, a - start); i < rows.length && rows[i][0] <= b - start; i++) {
        const d = merge(data, rows[i], start, day, live, now);
        if (d) out.push(d);
      }
    }
  };

  // look 40 min back: a bus thats super late is still coming.
  // yesterday is in here because the 1am buses belong to the day before
  for (const day of [addDays(today, -1), today, addDays(today, 1)]) collect(day, now - 40 * MIN, now + ahead);

  let nextDay = false;
  if (out.length < 4) {
    // dead of night. show when things start moving again
    nextDay = out.length === 0;
    const a = now + ahead + 1;
    const b = now + 14 * 3600;
    for (const day of [today, addDays(today, 1)]) collect(day, a, b);
  }

  out.sort((x, y) => x.est - y.est || x.route.localeCompare(y.route));
  return { campus: data.campus, now, departures: out.slice(0, limit), nextDay };
}

function merge(
  data: BoardData,
  row: BoardRow,
  start: number,
  day: string,
  live: LiveMap,
  now: number,
): Departure | null {
  const [dep, trip, r, s, st, shape, prev, into] = row;
  const route = data.routes[r];
  const stop = data.stops[st];
  const sched = start + dep;
  const feed = live[route.a];
  const update = trip ? feed?.trips.get(trip) : undefined;

  let est = sched;
  let status: Departure["status"] = "paper";
  let away: number | null = null;

  if (update?.cancelled) status = "cancelled";
  else if (update) {
    // loops can visit the same stop twice, take the one closest to the timetable
    let hit = -1;
    for (let i = 0; i < update.stops.length; i++) {
      if (update.stops[i].stop !== stop.id) continue;
      if (hit === -1 || Math.abs(update.stops[i].at - sched) < Math.abs(update.stops[hit].at - sched)) hit = i;
    }
    const at = hit === -1 ? null : update.stops[hit];
    // the same trip id runs every weekday. dont match todays bus with tomorrows timetable
    if (at && Math.abs(at.at - sched) < 90 * MIN) {
      if (at.skipped) status = "cancelled";
      else {
        status = "live";
        est = at.at;
        away = update.stops.slice(0, hit).filter((x) => x.at > now - 20).length;
      }
    } else if (sched < now + 2 * MIN) return null; // tracked, but our stop is behind it already
  }

  if (status === "paper" && feed && trip) {
    const before = prev ? feed.trips.get(prev) : undefined;
    const end = before?.stops.at(-1);
    if (before && !before.cancelled && end && Math.abs(end.at - sched) < 60 * MIN) {
      // it cant leave before it gets here. 45s for the driver to change the sign and breathe
      est = Math.max(sched, end.at + 45 + into);
      status = "inbound";
      away = before.stops.filter((x) => x.at > now - 20).length;
    } else if (!update && feed.buses.has(trip) && sched - now < 45 * MIN) status = "inbound";
  }

  const tracked = status === "live" || status === "inbound";
  const gone = tracked ? est < now - 20 : sched < now - 30;
  if (gone) return null;

  const bus = tracked ? (feed?.buses.get(trip) ?? feed?.buses.get(prev)) : undefined;
  const sign = data.signs[s];
  return {
    id: `${day}.${route.a}.${trip || `${route.n}-${dep}`}.${stop.id}`,
    agency: route.a,
    route: route.n,
    color: route.c,
    ink: route.i,
    to: sign[0],
    via: sign[1],
    stop: stop.l,
    platform: stop.p,
    walk: stop.w,
    sched,
    est,
    status,
    ghost: status === "paper" && AGENCIES[route.a].live && !!feed && sched - now < 6 * MIN,
    shape,
    at: [stop.x, stop.y],
    bus: bus ? { lon: bus.lon, lat: bus.lat, heading: bus.heading, away, full: bus.full } : null,
  };
}
