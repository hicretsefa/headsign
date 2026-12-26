// downloads the 4 timetables, keeps the tiny part we need and writes it to /data.
//   npm run data            uses the zips in .cache if theyre from today
//   npm run data -- --fresh re-downloads everything
//
// runs weekly in github actions, see .github/workflows/timetable.yml

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { AGENCIES, type AgencyId, CAMPUS_IDS, CAMPUSES, type CampusId } from "../lib/campuses.ts";
import { getOr } from "../lib/getOr.ts";
import { eachRow } from "../lib/gtfs/csv.ts";
import { encode, type LngLat, simplify } from "../lib/gtfs/polyline.ts";
import { cleanStop, parseHeadsign } from "../lib/headsigns.ts";
import { buildNetwork, type Pattern, profile } from "../lib/raptor.ts";
import { addDays, parseGtfsTime, ymd } from "../lib/time.ts";
import type { BoardData, HopsData } from "../lib/types.ts";
import { openZip } from "./zip.ts";

const SOURCES: Record<AgencyId, string> = {
  brampton: "https://www.arcgis.com/sharing/rest/content/items/a355aabd5a8c490186bdce559c9c75fb/data",
  miway: "https://www.miapp.ca/GTFS/google_transit.zip",
  oakville: "https://www.arcgis.com/sharing/rest/content/items/d78a1c1ad6a940009de8b68839a8f606/data",
  go: "https://assets.metrolinx.com/raw/upload/v1683228856/Documents/Metrolinx/Open%20Data/GO-GTFS.zip",
};

const DAYS_AHEAD = 42;
const today = ymd(Date.now() / 1000);
const window = Array.from({ length: DAYS_AHEAD + 2 }, (_, i) => addDays(today, i - 1));
const inWindow = new Set(window);
const t0 = performance.now();
const log = (...a: unknown[]) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s`.padStart(7), ...a);

type Stop = { agency: AgencyId; id: string; name: string; lat: number; lon: number; idx: number };
type Trip = {
  agency: AgencyId;
  id: string;
  route: string;
  service: string;
  head: string;
  shape: string;
  block: string;
  /** what the same physical bus does right before this trip */
  prev: string;
  stops: number[];
  arr: number[];
  dep: number[];
  noPickup: boolean[];
};
type Route = { short: string; name: string; color: string; ink: string };

const stops: Stop[] = [];
const stopIdx = new Map<string, number>();
const routes = new Map<string, Route>();
const trips: Trip[] = [];
const activeOn = new Map<string, Set<string>>(); // date -> "agency:service"
const shapes = new Map<string, LngLat[]>();
const meta: { agency: AgencyId; version: string; until: string; rows: number }[] = [];

async function download(agency: AgencyId): Promise<string> {
  mkdirSync(".cache/gtfs", { recursive: true });
  const file = `.cache/gtfs/${agency}.zip`;
  const fresh = existsSync(file) && Date.now() - statSync(file).mtimeMs < 20 * 3600_000;
  if (fresh && !process.argv.includes("--fresh")) return file;
  const res = await fetch(SOURCES[agency]);
  if (!res.ok) throw new Error(`${agency} timetable: http ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  log(agency, "downloaded");
  return file;
}

async function load(agency: AgencyId) {
  const zip = await openZip(await download(agency));
  const key = (s: string) => `${agency}:${s}`;

  let version = "";
  let until = "";
  await eachRow(await zip.lines("feed_info.txt"), (r) => {
    version = r("feed_version");
    until = r("feed_end_date");
  });

  await eachRow(await zip.lines("routes.txt"), (r) => {
    const fallback = AGENCIES[agency];
    routes.set(key(r("route_id")), {
      short: r("route_short_name") || r("route_id"),
      name: r("route_long_name"),
      color: r("route_color") ? `#${r("route_color").toLowerCase()}` : fallback.color,
      ink: r("route_text_color") ? `#${r("route_text_color").toLowerCase()}` : fallback.ink,
    });
  });

  await eachRow(await zip.lines("stops.txt"), (r) => {
    const idx = stops.length;
    stops.push({
      agency,
      id: r("stop_id"),
      name: r("stop_name"),
      lat: +r("stop_lat"),
      lon: +r("stop_lon"),
      idx,
    });
    stopIdx.set(key(r("stop_id")), idx);
  });

  // which services run on which of the days we care about
  const on = (day: string, service: string, yes: boolean) => {
    if (!inWindow.has(day)) return;
    const set = getOr(activeOn, day, () => new Set());
    if (yes) set.add(key(service));
    else set.delete(key(service));
  };
  const DOW = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  await eachRow(await zip.lines("calendar.txt"), (r) => {
    for (const day of window) {
      if (day < r("start_date") || day > r("end_date")) continue;
      const dow = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6))).getUTCDay();
      if (r(DOW[dow]) === "1") on(day, r("service_id"), true);
    }
  });
  await eachRow(await zip.lines("calendar_dates.txt"), (r) =>
    on(r("date"), r("service_id"), r("exception_type") === "1"),
  );
  const used = new Set([...activeOn.values()].flatMap((s) => [...s]));

  const tripIdx = new Map<string, number>();
  await eachRow(await zip.lines("trips.txt"), (r) => {
    if (!used.has(key(r("service_id")))) return;
    tripIdx.set(r("trip_id"), trips.length);
    trips.push({
      agency,
      id: r("trip_id"),
      route: key(r("route_id")),
      service: key(r("service_id")),
      head: r("trip_headsign"),
      shape: r("shape_id"),
      block: r("block_id"),
      prev: "",
      stops: [],
      arr: [],
      dep: [],
      noPickup: [],
    });
  });

  // spec says rows can come in any order. three agencies are nice about it, go isnt
  const seqs = new Map<number, number[]>();
  const messy = new Set<number>();
  const rows = await eachRow(await zip.lines("stop_times.txt"), (r) => {
    const i = tripIdx.get(r("trip_id"));
    if (i === undefined) return;
    const t = trips[i];
    const arr = r("arrival_time") || r("departure_time");
    if (!arr) return; // untimed stop, nobody is catching a bus with that
    const n = +r("stop_sequence");
    const seq = getOr(seqs, i, () => []);
    if (seq.length && n < seq[seq.length - 1]) messy.add(i);
    seq.push(n);
    t.stops.push(stopIdx.get(key(r("stop_id"))) as number);
    t.arr.push(parseGtfsTime(arr));
    t.dep.push(parseGtfsTime(r("departure_time") || arr));
    t.noPickup.push(r("pickup_type") === "1");
  });
  for (const i of messy) {
    const t = trips[i];
    const seq = seqs.get(i) as number[];
    const order = seq.map((_, k) => k).sort((a, b) => seq[a] - seq[b]);
    t.stops = order.map((k) => t.stops[k]);
    t.arr = order.map((k) => t.arr[k]);
    t.dep = order.map((k) => t.dep[k]);
    t.noPickup = order.map((k) => t.noPickup[k]);
  }

  meta.push({ agency, version, until, rows });
  zip.close();
  log(agency, `${rows.toLocaleString()} stop times, kept ${tripIdx.size.toLocaleString()} trips`);
}

async function loadShapes(agency: AgencyId, wanted: Set<string>) {
  const zip = await openZip(await download(agency));
  await eachRow(await zip.lines("shapes.txt"), (r) => {
    const id = r("shape_id");
    if (!wanted.has(id)) return;
    const k = `${agency}:${id}`;
    getOr(shapes, k, () => []).push([+r("shape_pt_lon"), +r("shape_pt_lat")]);
  });
  zip.close();
}

function linkBlocks() {
  const blocks = new Map<string, Trip[]>();
  for (const t of trips) {
    if (!t.block || !AGENCIES[t.agency].live || !t.stops.length) continue;
    const k = `${t.service}|${t.block}`;
    const g = blocks.get(k);
    if (g) g.push(t);
    else blocks.set(k, [t]);
  }
  for (const list of blocks.values()) {
    list.sort((a, b) => a.dep[0] - b.dep[0]);
    for (let i = 1; i < list.length; i++) {
      const gap = list[i].dep[0] - (list[i - 1].arr.at(-1) as number);
      if (gap >= -60 && gap < 45 * 60) list[i].prev = list[i - 1].id;
    }
  }
}

const indexer = <T>() => {
  const list: T[] = [];
  const seen = new Map<string, number>();
  return {
    list,
    add(x: T): number {
      const k = JSON.stringify(x);
      let i = seen.get(k);
      if (i === undefined) {
        i = list.length;
        list.push(x);
        seen.set(k, i);
      }
      return i;
    },
  };
};

const signOf = (t: Trip) => {
  const r = routes.get(t.route) as Route;
  return parseHeadsign(t.agency, t.head, r.short, r.name, stops[t.stops.at(-1) as number].name);
};

// ---------------------------------------------------------------- boards

const platformOf = (name: string) => name.match(/Platform (\w)$/i)?.[1] ?? "";

function campusStops(id: CampusId) {
  const c = CAMPUSES[id];
  const list: { idx: number; label: string; platform: string; walk: number }[] = [];
  for (const s of c.stops) {
    const idx = stopIdx.get(`${s.agency}:${s.id}`);
    if (idx === undefined) {
      console.warn(`!! ${id}: stop ${s.agency}:${s.id} is gone from the feed`);
      continue;
    }
    list.push({ idx, label: s.label, platform: platformOf(stops[idx].name), walk: s.walk });
  }
  for (const st of c.stations) {
    const kids = stops.filter((s) => s.agency === st.agency && s.name.startsWith(st.name));
    if (!kids.length) console.warn(`!! ${id}: no platforms found for ${st.name}`);
    // platforms go first, theyre where the boards are
    list.unshift(
      ...kids.map((s) => ({
        idx: s.idx,
        label: st.label,
        platform: platformOf(s.name),
        walk: st.walk,
      })),
    );
  }
  return list;
}

function buildBoard(id: CampusId): { board: BoardData; shapeKeys: string[] } {
  const here = campusStops(id);
  const rank = new Map(here.map((s, i) => [s.idx, i]));
  const rt = indexer<BoardData["routes"][number]>();
  const signs = indexer<[string, string]>();
  const st = indexer<BoardData["stops"][number]>();
  const shapeKeys: string[] = [];
  const shapeAt = new Map<string, number>();
  const services = new Map<string, BoardData["services"][string]>();

  for (const t of trips) {
    // best campus stop on this trip where you can actually get on
    let pick = -1;
    for (let k = 0; k < t.stops.length - 1; k++) {
      const r = rank.get(t.stops[k]);
      if (r === undefined || t.noPickup[k]) continue;
      if (pick === -1 || r < (rank.get(t.stops[pick]) as number)) pick = k;
    }
    if (pick === -1) continue;
    const route = routes.get(t.route) as Route;
    const sign = signOf(t);
    if (/^3\d\d$/.test(route.short) && t.agency === "miway") continue; // highschool specials
    if (/turner fenton/i.test(t.head)) continue;
    const stop = here[rank.get(t.stops[pick]) as number];
    const s = stops[stop.idx];
    const shapeKey = `${t.agency}:${t.shape}`;
    if (!shapeAt.has(shapeKey)) {
      shapeAt.set(shapeKey, shapeKeys.length);
      shapeKeys.push(shapeKey);
    }
    getOr(services, t.service, () => []).push([
      t.dep[pick],
      t.agency === "go" ? "" : t.id,
      rt.add({ a: t.agency, n: sign.route, c: route.color, i: route.ink }),
      signs.add([sign.to, sign.via]),
      st.add({
        a: t.agency,
        id: s.id,
        l: stop.label,
        p: stop.platform,
        w: stop.walk,
        y: +s.lat.toFixed(5),
        x: +s.lon.toFixed(5),
      }),
      shapeAt.get(shapeKey) as number,
      t.prev,
      t.dep[pick] - t.dep[0],
    ]);
  }

  // go transit makes a brand new service id for every single day, even if nothing changed.
  // point the identical ones at the same list
  const alias = new Map<string, string>();
  const seen = new Map<string, string>();
  const slim: BoardData["services"] = {};
  for (const [k, rows] of services) {
    rows.sort((a, b) => a[0] - b[0]);
    const body = JSON.stringify(rows);
    const twin = seen.get(body);
    if (twin) alias.set(k, twin);
    else {
      seen.set(body, k);
      slim[k] = rows;
    }
  }
  const dates: Record<string, string[]> = {};
  for (const day of window) {
    dates[day] = [...(activeOn.get(day) ?? [])].map((s) => alias.get(s) ?? s).filter((s) => slim[s]);
  }
  return {
    board: { campus: id, routes: rt.list, signs: signs.list, stops: st.list, services: slim, dates },
    shapeKeys,
  };
}

// ---------------------------------------------------------------- campus to campus

const meters = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const kx = 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot((a.lon - b.lon) * kx, (a.lat - b.lat) * 110540);
};
// 1.3 because nobody walks in a straight line, 1.25 m/s because backpacks
const walkSecs = (m: number) => Math.round((m * 1.3) / 1.25);

function networkFor(day: string) {
  const on = activeOn.get(day) ?? new Set();
  const groups = new Map<string, Trip[]>();
  for (const t of trips) {
    if (!on.has(t.service) || t.stops.length < 2) continue;
    const k = `${t.route}|${t.stops.join(",")}`;
    const g = groups.get(k);
    if (g) g.push(t);
    else groups.set(k, [t]);
  }
  const patterns: Pattern[] = [];
  const tripsOf: Trip[][] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.dep[0] - b.dep[0]);
    // raptor assumes buses dont overtake each other. sometimes on paper they do, so split those out
    const lanes: Trip[][] = [];
    for (const t of group) {
      const lane = lanes.find((l) => {
        const last = l[l.length - 1];
        return last.arr.every((x, i) => x <= t.arr[i]) && last.dep.every((x, i) => x <= t.dep[i]);
      });
      if (lane) lane.push(t);
      else lanes.push([t]);
    }
    for (const lane of lanes) {
      const n = lane[0].stops.length;
      const dep = new Int32Array(lane.length * n);
      const arr = new Int32Array(lane.length * n);
      lane.forEach((t, i) => {
        dep.set(t.dep, i * n);
        arr.set(t.arr, i * n);
      });
      patterns.push({ stops: Int32Array.from(lane[0].stops), dep, arr, trips: lane.length });
      tripsOf.push(lane);
    }
  }

  // footpaths between nearby stops, found with a dumb grid
  const cell = 0.004;
  const grid = new Map<string, Stop[]>();
  const used = new Set(patterns.flatMap((p) => [...p.stops]));
  for (const i of used) {
    const s = stops[i];
    const k = `${Math.floor(s.lat / cell)},${Math.floor(s.lon / cell)}`;
    const g = grid.get(k);
    if (g) g.push(s);
    else grid.set(k, [s]);
  }
  const walks: [number, number, number][] = [];
  for (const i of used) {
    const s = stops[i];
    const cy = Math.floor(s.lat / cell);
    const cx = Math.floor(s.lon / cell);
    for (let y = cy - 1; y <= cy + 1; y++)
      for (let x = cx - 1; x <= cx + 1; x++)
        for (const o of grid.get(`${y},${x}`) ?? []) {
          if (o.idx <= i) continue;
          const m = meters(s, o);
          if (m <= 380) walks.push([i, o.idx, walkSecs(m)]);
        }
  }
  return { net: buildNetwork(stops.length, patterns, walks), tripsOf, used };
}

function buildHops(): HopsData {
  const st = indexer<[string, number, number]>();
  const signs = indexer<[AgencyId, string, string, string, string, string]>();
  const sets: HopsData["sets"] = [];
  const dates: Record<string, number> = {};
  const seen = new Map<string, number>();

  // same trick as above: two days with the same buses get the same answer
  const fingerprints = new Map<string, string>();
  const byService = new Map<string, Trip[]>();
  for (const t of trips) {
    const g = byService.get(t.service);
    if (g) g.push(t);
    else byService.set(t.service, [t]);
  }
  for (const [service, list] of byService) {
    if (!service.startsWith("go:")) {
      fingerprints.set(service, service);
      continue;
    }
    const lines = list.map((t) => `${t.head}|${t.stops}|${t.dep}`).sort();
    fingerprints.set(service, `go:${createHash("sha1").update(lines.join("\n")).digest("hex")}`);
  }

  for (const day of window) {
    const print = [...(activeOn.get(day) ?? [])]
      .map((s) => fingerprints.get(s) ?? "")
      .sort()
      .join(" ");
    const known = seen.get(print);
    if (known !== undefined) {
      dates[day] = known;
      continue;
    }
    const { net, tripsOf, used } = networkFor(day);
    // stops we know get the walk time from campuses.ts. random ones nearby get a small penalty,
    // otherwise it sends you across mclaughlin to save 40 seconds
    const near = (c: CampusId) => {
      const known = new Map(campusStops(c).map((s) => [s.idx, s.walk * 60]));
      return [...used]
        .map((i) => ({ stop: i, m: meters(CAMPUSES[c], stops[i]) }))
        .filter((x) => x.m < 620 || known.has(x.stop))
        .map((x) => ({ stop: x.stop, walk: known.get(x.stop) ?? walkSecs(x.m) + 120 }));
    };
    const campusName = new Map(CAMPUS_IDS.flatMap((c) => campusStops(c).map((s) => [s.idx, s.label] as const)));
    const access = Object.fromEntries(CAMPUS_IDS.map((c) => [c, near(c)])) as Record<
      CampusId,
      { stop: number; walk: number }[]
    >;

    const set: HopsData["sets"][number] = {};
    for (const a of CAMPUS_IDS)
      for (const b of CAMPUS_IDS) {
        if (a === b) continue;
        const found = profile(net, access[a], access[b], { start: 5 * 3600, end: 25 * 3600, maxRides: 3 });
        const walkTo = new Map(access[a].map((x) => [x.stop, x.walk]));
        const rows = found.map((f) => {
          const legs = f.rides.map((r) => {
            const p = net.patterns[r.pattern];
            const n = p.stops.length;
            const t = tripsOf[r.pattern][r.trip];
            const sign = signOf(t);
            const route = routes.get(t.route) as Route;
            const stop = (i: number) => {
              const s = stops[p.stops[i]];
              return st.add([campusName.get(s.idx) ?? cleanStop(s.name), +s.lat.toFixed(5), +s.lon.toFixed(5)]);
            };
            return [
              signs.add([t.agency, sign.route, sign.to, sign.via, route.color, route.ink]),
              t.agency === "go" ? "" : t.id,
              stop(r.from),
              stop(r.to),
              p.dep[r.trip * n + r.from],
              p.arr[r.trip * n + r.to],
              r.to - r.from,
              stops[p.stops[r.from]].id,
              stops[p.stops[r.to]].id,
            ] as HopsData["sets"][number][string][number][2][number];
          });
          const first = net.patterns[f.rides[0].pattern].stops[f.rides[0].from];
          return [legs[0][4] - (walkTo.get(first) ?? 0), f.arrive, legs] as HopsData["sets"][number][string][number];
        });
        // drop silly ones: way slower than the usual trip that day
        const fastest = Math.min(...rows.map((r) => r[1] - r[0]));
        set[`${a}>${b}`] = rows.filter((r) => r[1] - r[0] <= Math.max(fastest * 1.9, fastest + 2400));
      }
    seen.set(print, sets.length);
    dates[day] = sets.length;
    sets.push(set);
    log(
      "hops",
      day,
      Object.entries(set)
        .map(([k, v]) => `${k} ${v.length}`)
        .join("  "),
    );
  }
  return { stops: st.list, signs: signs.list, dates, sets };
}

// ---------------------------------------------------------------- go

for (const a of Object.keys(SOURCES) as AgencyId[]) await load(a);
linkBlocks();

const boards = CAMPUS_IDS.map((id) => ({ id, ...buildBoard(id) }));
for (const a of Object.keys(SOURCES) as AgencyId[]) {
  const wanted = boards.flatMap((b) => b.shapeKeys).filter((k) => k.startsWith(`${a}:`));
  await loadShapes(a, new Set(wanted.map((k) => k.slice(a.length + 1))));
}
log("shapes", shapes.size);

mkdirSync("data", { recursive: true });
mkdirSync("public/data", { recursive: true });
const save = (file: string, x: unknown) => {
  const s = JSON.stringify(x);
  writeFileSync(file, s);
  log(file, `${(s.length / 1024).toFixed(0)}kb`);
};
for (const b of boards) {
  save(`data/board-${b.id}.json`, b.board);
  save(
    `public/data/shapes-${b.id}.json`,
    b.shapeKeys.map((k) => encode(simplify(shapes.get(k) ?? [], 7))),
  );
}
save("data/hops.json", buildHops());
save("data/meta.json", {
  built: new Date().toISOString(),
  until: window.at(-1),
  feeds: meta,
});
log("done");
