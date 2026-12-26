import { describe, expect, it } from "vitest";
import { nextHops } from "../lib/hops.ts";
import { kindOf } from "../lib/sky.ts";
import { serviceStart } from "../lib/time.ts";
import type { HopsData } from "../lib/types.ts";

const DAY = "20270105";
const S = serviceStart(DAY);
const H = 3600;
const data: HopsData = {
  stops: [
    ["MiWay loop", 0, 0],
    ["City Centre Terminal", 0, 0],
    ["Square One GO", 0, 0],
    ["GO stop, campus loop", 0, 0],
  ],
  signs: [
    ["miway", "66", "City Centre", "McLaughlin", "#000", "#fff"],
    ["go", "56", "Oakville GO", "GO bus", "#000", "#fff"],
  ],
  dates: { [DAY]: 0 },
  sets: [
    {
      "davis>trafalgar": [
        [
          8 * H - 180,
          9 * H + 1000,
          [
            [0, "T66", 0, 1, 8 * H, 8 * H + 1800, 20, "LOOP", "CCTT"],
            [1, "", 2, 3, 8 * H + 2100, 9 * H + 880, 3, "SQ1", "TRAF"],
          ],
        ],
      ],
    },
  ],
};

describe("campus to campus", () => {
  it("shows the timetable when nothing is live", () => {
    const [t] = nextHops(data, "davis>trafalgar", {}, S + 7 * H);
    expect(t.leave).toBe(S + 8 * H - 180);
    expect(t.gaps).toEqual([300]);
    expect(t.broken).toBe(false);
  });

  it("warns when the first bus is so late you miss the second one", () => {
    const late = 280;
    const live = {
      miway: {
        at: 0,
        buses: new Map(),
        trips: new Map([
          [
            "T66",
            {
              cancelled: false,
              stops: [
                { stop: "LOOP", at: S + 8 * H + late, skipped: false },
                { stop: "CCTT", at: S + 8 * H + 1800 + late, skipped: false },
              ],
            },
          ],
        ]),
      },
    };
    const [t] = nextHops(data, "davis>trafalgar", live, S + 7 * H + 3000);
    expect(t.gaps).toEqual([20]);
    expect(t.broken).toBe(true);
    expect(t.legs[0].status).toBe("live");
  });

  it("does not list trips you already missed", () => {
    expect(nextHops(data, "davis>trafalgar", {}, S + 8 * H)).toHaveLength(0);
  });
});

describe("weather codes", () => {
  it("maps the ones that actually happen in ontario", () => {
    expect(kindOf(0).kind).toBe("clear");
    expect(kindOf(3).kind).toBe("cloudy");
    expect(kindOf(48).kind).toBe("fog");
    expect(kindOf(61).kind).toBe("rain");
    expect(kindOf(75)).toEqual({ kind: "snow", heavy: true });
    expect(kindOf(95).kind).toBe("storm");
  });
});
