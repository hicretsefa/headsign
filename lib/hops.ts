import type { LiveMap } from "./board.ts";
import { AGENCIES } from "./campuses.ts";
import { addDays, serviceStart, ymd } from "./time.ts";
import type { HopsData, Status } from "./types.ts";

export type Leg = {
  agency: string;
  route: string;
  color: string;
  ink: string;
  to: string;
  from: string;
  off: string;
  dep: number;
  arr: number;
  late: number; // seconds, 0 when we dont know
  status: Status;
  stops: number;
};
export type Trip = {
  id: string;
  leave: number;
  arrive: number;
  legs: Leg[];
  /** seconds you get at each transfer, using live times if we have them */
  gaps: number[];
  /** a transfer thats probably not happening */
  broken: boolean;
};

export function nextHops(data: HopsData, pair: string, live: LiveMap, now: number, limit = 5): Trip[] {
  const out: Trip[] = [];
  const today = ymd(now);
  for (const day of [addDays(today, -1), today, addDays(today, 1)]) {
    const set = data.sets[data.dates[day]]?.[pair];
    if (!set) continue;
    const start = serviceStart(day);
    for (const [depart, arrive, raw] of set) {
      const leave = start + depart;
      if (leave < now - 60 || leave > now + 20 * 3600) continue;
      if (out.length >= limit) break;

      const legs = raw.map(([sign, trip, a, b, dep, arr, stops, fromId, toId]): Leg => {
        const [agency, route, to, , color, ink] = data.signs[sign];
        const up = trip ? live[agency]?.trips.get(trip) : undefined;
        const at = (id: string, sched: number) =>
          up?.stops.find((s) => s.stop === id && s.at && Math.abs(s.at - sched) < 5400)?.at;
        const depAt = at(fromId, start + dep);
        const arrAt = at(toId, start + arr);
        const late = (depAt ?? start + dep) - (start + dep);
        return {
          agency: AGENCIES[agency].short,
          route,
          color,
          ink,
          to,
          from: data.stops[a][0],
          off: data.stops[b][0],
          dep: depAt ?? start + dep,
          arr: arrAt ?? start + arr + Math.max(0, late),
          late,
          status: up?.cancelled ? "cancelled" : depAt ? "live" : "paper",
          stops,
        };
      });
      const gaps = legs.slice(1).map((l, i) => l.dep - legs[i].arr);
      out.push({
        id: `${day}-${depart}-${arrive}`,
        leave: leave + Math.max(0, legs[0].late),
        arrive: start + arrive + (legs[legs.length - 1].arr - (start + raw[raw.length - 1][5])),
        legs,
        gaps,
        broken: gaps.some((g) => g < 45) || legs.some((l) => l.status === "cancelled"),
      });
    }
  }
  return out;
}
