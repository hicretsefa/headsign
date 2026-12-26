import gtfs from "gtfs-realtime-bindings";
import type { AgencyId } from "../campuses.ts";
import { getOr } from "../getOr.ts";

const { FeedMessage } = gtfs.transit_realtime;

const FEEDS: Partial<Record<AgencyId, { trips: string; buses: string }>> = {
  brampton: {
    trips: "https://gtfs-rt-merge.prod.bt-cadavl.com/BramptonTransit/GTFS/merged_TripUpdate.pb",
    buses: "https://gtfs-rt-merge.prod.bt-cadavl.com/BramptonTransit/GTFS/merged_VehiclePosition.pb",
  },
  miway: {
    trips: "https://www.miapp.ca/GTFS_RT/TripUpdate/TripUpdates.pb",
    buses: "https://www.miapp.ca/GTFS_RT/Vehicle/VehiclePositions.pb",
  },
  oakville: {
    trips: "https://busfinder.oakvilletransit.ca/gtfsrt/trips",
    buses: "https://busfinder.oakvilletransit.ca/gtfsrt/vehicles",
  },
};

export type StopTime = { stop: string; at: number; skipped: boolean };
export type Bus = { lon: number; lat: number; heading: number | null; full: number | null; seen: number };
export type Live = {
  at: number;
  trips: Map<string, { cancelled: boolean; stops: StopTime[] }>;
  buses: Map<string, Bus>;
};

// protobufjs hands you a number or a Long object depending on its mood
const num = (x: unknown): number => {
  if (typeof x === "number") return x;
  if (x && typeof x === "object" && "toNumber" in x) return (x as { toNumber(): number }).toNumber();
  return Number(x ?? 0);
};

const CANCELED = 3;
const SKIPPED = 1;

export function decodeFeeds(tripBytes: Uint8Array, busBytes: Uint8Array): Live {
  const t = FeedMessage.decode(tripBytes);
  const b = FeedMessage.decode(busBytes);

  const trips: Live["trips"] = new Map();
  for (const e of t.entity) {
    const u = e.tripUpdate;
    const id = u?.trip?.tripId;
    if (!u || !id) continue;
    trips.set(id, {
      cancelled: u.trip.scheduleRelationship === CANCELED,
      stops: (u.stopTimeUpdate ?? []).flatMap((s) => {
        // when a bus waits at a stop, departure is what matters to the person running for it
        const at = num(s.departure?.time) || num(s.arrival?.time);
        const skipped = s.scheduleRelationship === SKIPPED;
        return s.stopId && (at || skipped) ? [{ stop: s.stopId, at, skipped }] : [];
      }),
    });
  }

  const buses: Live["buses"] = new Map();
  for (const e of b.entity) {
    const v = e.vehicle;
    const id = v?.trip?.tripId;
    if (!v?.position || !id || !v.position.latitude) continue;
    buses.set(id, {
      lon: v.position.longitude,
      lat: v.position.latitude,
      heading: v.position.bearing ?? null,
      full: v.occupancyPercentage || null,
      seen: num(v.timestamp),
    });
  }
  return { at: num(t.header.timestamp), trips, buses };
}

async function grab(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4500) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return new Uint8Array(await res.arrayBuffer());
}

const TTL = 9_000;
const STILL_USEFUL = 150; // seconds. older than this and the predictions are basically lies

type Slot = { at: number; busy: Promise<Live | null> | null; last: Live | null };
const slots = new Map<AgencyId, Slot>();

/** latest feed for an agency. shared between requests so 50 people refreshing = 1 fetch */
export async function getLive(agency: AgencyId): Promise<{ live: Live | null; state: "ok" | "old" | "down" }> {
  const feed = FEEDS[agency];
  if (!feed) return { live: null, state: "down" };
  const slot = getOr<AgencyId, Slot>(slots, agency, () => ({ at: 0, busy: null, last: null }));

  if (Date.now() - slot.at > TTL && !slot.busy) {
    const s = slot;
    s.busy = Promise.all([grab(feed.trips), grab(feed.buses)])
      .then(([a, b]) => {
        s.last = decodeFeeds(a, b);
        return s.last;
      })
      .catch((err) => {
        console.warn(`[feeds] ${agency}:`, String(err));
        return s.last;
      })
      .finally(() => {
        s.at = Date.now();
        s.busy = null;
      });
  }
  const live = slot.busy ? await slot.busy : slot.last;
  if (!live) return { live: null, state: "down" };
  const age = Date.now() / 1000 - live.at;
  if (age > STILL_USEFUL) return { live: null, state: "down" };
  return { live, state: age > 75 ? "old" : "ok" };
}
