import { describe, expect, it } from "vitest";
import { assemble } from "../lib/board.ts";
import type { Live } from "../lib/realtime/feeds.ts";
import { serviceStart } from "../lib/time.ts";
import type { BoardData, BoardRow } from "../lib/types.ts";

const DAY = "20270105";
const T = (h: number, m = 0) => serviceStart(DAY) + h * 3600 + m * 60;
const row = (h: number, m: number, trip: string, prev = "", into = 0): BoardRow => [
  h * 3600 + m * 60,
  trip,
  0,
  0,
  0,
  0,
  prev,
  into,
];

const data = (rows: BoardRow[], extra: Partial<BoardData> = {}): BoardData => ({
  campus: "davis",
  routes: [{ a: "miway", n: "66", c: "#000", i: "#fff" }],
  signs: [["City Centre", "McLaughlin"]],
  stops: [{ a: "miway", id: "LOOP", l: "MiWay loop", p: "", w: 3, y: 43.6, x: -79.7 }],
  services: { wk: rows },
  dates: { [DAY]: ["wk"] },
  ...extra,
});

const live = (trips: Record<string, { stops: [string, number][]; cancelled?: boolean }>): { miway: Live } => ({
  miway: {
    at: 0,
    buses: new Map([["A", { lon: -79.7, lat: 43.6, heading: 90, full: 20, seen: 0 }]]),
    trips: new Map(
      Object.entries(trips).map(([k, v]) => [
        k,
        { cancelled: !!v.cancelled, stops: v.stops.map(([stop, at]) => ({ stop, at, skipped: false })) },
      ]),
    ),
  },
});

describe("board", () => {
  it("falls back to the timetable when nothing is tracked", () => {
    const b = assemble(data([row(8, 0, "A"), row(8, 30, "B")]), {}, T(7, 50));
    expect(b.departures.map((d) => d.status)).toEqual(["paper", "paper"]);
    expect(b.departures[0].est).toBe(T(8, 0));
  });

  it("uses the live prediction and counts stops", () => {
    const b = assemble(
      data([row(8, 0, "A")]),
      live({
        A: {
          stops: [
            ["X", T(7, 55)],
            ["Y", T(7, 58)],
            ["LOOP", T(8, 6)],
          ],
        },
      }),
      T(7, 56),
    );
    expect(b.departures[0]).toMatchObject({ status: "live", est: T(8, 6), sched: T(8, 0) });
    expect(b.departures[0].bus).toMatchObject({ away: 1, full: 20 });
  });

  it("keeps a bus thats 20 min late, drops one that already left", () => {
    const rows = [row(7, 40, "A"), row(7, 45, "B")];
    const b = assemble(
      data(rows),
      live({ A: { stops: [["LOOP", T(8, 1)]] }, B: { stops: [["AFTER", T(7, 58)]] } }),
      T(7, 56),
    );
    expect(b.departures.map((d) => d.id.split(".")[2])).toEqual(["A"]);
  });

  it("follows the bus through its previous run", () => {
    const b = assemble(
      data([row(8, 0, "B", "A", 0)]),
      live({
        A: {
          stops: [
            ["X", T(7, 58)],
            ["END", T(8, 4)],
          ],
        },
      }),
      T(7, 56),
    );
    // gets in at 8:04, so it cant leave at 8:00
    expect(b.departures[0]).toMatchObject({ status: "inbound", est: T(8, 4) + 45 });
    expect(b.departures[0].bus).not.toBeNull();
  });

  it("doesnt promise an early departure just because the bus is early", () => {
    const b = assemble(data([row(8, 0, "B", "A", 0)]), live({ A: { stops: [["END", T(7, 50)]] } }), T(7, 45));
    expect(b.departures[0].est).toBe(T(8, 0));
  });

  it("shows cancelled trips instead of hiding them", () => {
    const b = assemble(data([row(8, 0, "A")]), live({ A: { stops: [], cancelled: true } }), T(7, 56));
    expect(b.departures[0].status).toBe("cancelled");
  });

  it("does not mix up the same trip id on two days", () => {
    const next = "20270106";
    const d = data([row(1, 0, "A")], { dates: { [DAY]: [], [next]: ["wk"] } });
    // its 11pm, tomorrow's 1am trip has the same id as something running right now
    const b = assemble(d, live({ A: { stops: [["LOOP", T(23, 5)]] } }), T(23, 0));
    expect(b.departures[0].status).toBe("paper");
  });

  it("after midnight it still reads yesterdays timetable", () => {
    const b = assemble(data([row(25, 10, "N")]), {}, T(24, 50));
    expect(b.departures).toHaveLength(1);
    expect(b.nextDay).toBe(false);
  });

  it("at 3am it shows the first morning buses", () => {
    const b = assemble(data([row(8, 0, "A")]), {}, T(3, 0));
    expect(b.nextDay).toBe(true);
    expect(b.departures[0].sched).toBe(T(8, 0));
  });
});
