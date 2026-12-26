import type { AgencyId, CampusId } from "./campuses.ts";

// ---- files in /data. keys are one letter because these get big

export type BoardRow = [
  dep: number, // seconds into the service day
  trip: string, // "" for go buses
  route: number,
  sign: number,
  stop: number,
  shape: number,
  prev: string, // trip the same bus runs right before this one
  into: number, // seconds from the start of the trip to our stop
];

export type BoardData = {
  campus: CampusId;
  routes: { a: AgencyId; n: string; c: string; i: string }[];
  signs: [to: string, via: string][];
  stops: { a: AgencyId; id: string; l: string; p: string; w: number; y: number; x: number }[];
  services: Record<string, BoardRow[]>;
  dates: Record<string, string[]>;
};

export type HopLeg = [
  sign: number,
  trip: string,
  from: number,
  to: number,
  dep: number,
  arr: number,
  hops: number,
  fromId: string,
  toId: string,
];

export type HopsData = {
  stops: [name: string, lat: number, lon: number][];
  signs: [agency: AgencyId, route: string, to: string, via: string, color: string, ink: string][];
  dates: Record<string, number>;
  sets: Record<string, [depart: number, arrive: number, legs: HopLeg[]][]>[];
};

// ---- what the api sends to the browser

// live      the agency is tracking this exact trip
// inbound   its not tracked yet, but we can see the bus finishing the run before it
// paper     timetable only
export type Status = "live" | "inbound" | "paper" | "cancelled";

export type Departure = {
  id: string;
  agency: AgencyId;
  route: string;
  color: string;
  ink: string;
  to: string;
  via: string;
  stop: string;
  platform: string;
  walk: number;
  sched: number; // unix seconds
  est: number;
  status: Status;
  /** should have a signal by now but doesnt */
  ghost: boolean;
  shape: number;
  at: [lon: number, lat: number]; // the stop
  bus: null | { lon: number; lat: number; heading: number | null; away: number | null; full: number | null };
};

export type Board = {
  campus: CampusId;
  now: number;
  departures: Departure[];
  feeds: Partial<Record<AgencyId, "ok" | "old" | "down">>;
  nextDay: boolean;
};
