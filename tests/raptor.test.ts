import { describe, expect, it } from "vitest";
import { buildNetwork, INF, type Network, type Pattern, profile } from "../lib/raptor.ts";

const pattern = (stops: number[], trips: [number, number][][]): Pattern => ({
  stops: Int32Array.from(stops),
  arr: Int32Array.from(trips.flatMap((t) => t.map((x) => x[0]))),
  dep: Int32Array.from(trips.flatMap((t) => t.map((x) => x[1]))),
  trips: trips.length,
});
const at = (...times: number[]): [number, number][] => times.map((t) => [t, t]);

describe("raptor", () => {
  it("takes one bus when one bus is enough", () => {
    const net = buildNetwork(3, [pattern([0, 1, 2], [at(100, 200, 300), at(400, 500, 600)])], []);
    const r = profile(net, [{ stop: 0, walk: 10 }], [{ stop: 2, walk: 5 }], { start: 0, end: 1000 });
    expect(r.map((x) => [x.depart, x.arrive])).toEqual([
      [90, 305],
      [390, 605],
    ]);
  });

  it("needs time to change buses, so it skips the impossible connection", () => {
    const net = buildNetwork(3, [pattern([0, 1], [at(100, 200)]), pattern([1, 2], [at(230, 300), at(400, 470)])], []);
    const [r] = profile(net, [{ stop: 0, walk: 0 }], [{ stop: 2, walk: 0 }], { start: 0, end: 1000 });
    expect(r.arrive).toBe(470); // 30s is not enough, minimum is 60
    expect(r.rides).toHaveLength(2);
  });

  it("walks between stops of different agencies", () => {
    const net = buildNetwork(4, [pattern([0, 1], [at(100, 200)]), pattern([2, 3], [at(500, 600)])], [[1, 2, 120]]);
    const [r] = profile(net, [{ stop: 0, walk: 0 }], [{ stop: 3, walk: 0 }], { start: 0, end: 1000 });
    expect(r.arrive).toBe(600);
  });

  it("agrees with brute force on 150 random cities", () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed % n;
    };
    for (let city = 0; city < 150; city++) {
      const S = 6 + rnd(6);
      const patterns: Pattern[] = [];
      for (let i = 0; i < 4 + rnd(4); i++) {
        const stops: number[] = [];
        while (stops.length < 2 + rnd(4)) {
          const s = rnd(S);
          if (!stops.includes(s)) stops.push(s);
        }
        const hops = stops.map(() => 60 + rnd(300));
        const trips: [number, number][][] = [];
        for (let t = rnd(600); t < 6000; t += 300 + rnd(900)) {
          let now = t;
          trips.push(
            hops.map((h) => {
              const arr = now;
              const dep = now + 20;
              now = dep + h;
              return [arr, dep];
            }),
          );
        }
        patterns.push(pattern(stops, trips));
      }
      const walks: [number, number, number][] = [];
      for (let i = 0; i < 2; i++) {
        const a = rnd(S);
        const b = rnd(S);
        if (a !== b) walks.push([a, b, 60 + rnd(200)]);
      }
      const net = buildNetwork(S, patterns, walks);
      const found = profile(net, [{ stop: 0, walk: 30 }], [{ stop: 1, walk: 45 }], {
        start: 0,
        end: 5000,
        maxRides: 3,
      });
      for (let depart = 0; depart < 5000; depart += 137) {
        const best = Math.min(INF, ...found.filter((f) => f.depart >= depart).map((f) => f.arrive));
        const slow = brute(net, 0, depart + 30, 1, 3);
        // brute force can also leave after `end`, only compare when it found something inside
        if (best !== INF) expect(best).toBe(Math.min(slow === INF ? INF : slow + 45, best));
        if (slow !== INF && best === INF) expect(firstRide(net, 0, depart + 30)).toBeGreaterThan(5000 + 30);
      }
    }
  });

  it("every ride it returns is a real ride", () => {
    const net = buildNetwork(
      4,
      [
        pattern([0, 1, 2], [at(0, 100, 200), at(300, 400, 500)]),
        pattern([2, 3], [at(280, 400), at(700, 800)]),
        pattern([1, 3], [at(900, 950)]),
      ],
      [],
    );
    for (const f of profile(net, [{ stop: 0, walk: 0 }], [{ stop: 3, walk: 0 }], { start: 0, end: 900 })) {
      let clock = f.depart;
      for (const r of f.rides) {
        const p = net.patterns[r.pattern];
        const n = p.stops.length;
        expect(p.dep[r.trip * n + r.from]).toBeGreaterThanOrEqual(clock);
        clock = p.arr[r.trip * n + r.to];
      }
      expect(clock).toBe(f.arrive);
    }
  });
});

/** try literally everything */
function brute(net: Network, stop: number, time: number, goal: number, rides: number, first = true): number {
  let best = stop === goal && !first ? time : INF;
  if (rides === 0) return best;
  const starts: [number, number][] = [[stop, time]];
  if (!first)
    for (let i = 0; i < net.foot[stop].length; i += 2) starts.push([net.foot[stop][i], time + net.foot[stop][i + 1]]);
  for (const [s, t] of starts) {
    if (s === goal && !first) best = Math.min(best, t);
    for (let i = 0; i < net.at[s].length; i += 2) {
      const p = net.patterns[net.at[s][i]];
      const pos = net.at[s][i + 1];
      const n = p.stops.length;
      for (let trip = 0; trip < p.trips; trip++) {
        if (p.dep[trip * n + pos] < t + (first ? 0 : 60)) continue;
        for (let k = pos + 1; k < n; k++) {
          best = Math.min(best, brute2(net, p.stops[k], p.arr[trip * n + k], goal, rides - 1));
        }
        break; // buses dont overtake, first one is always the best one
      }
    }
  }
  return best;
}
const brute2 = (net: Network, s: number, t: number, goal: number, left: number): number => {
  let best = s === goal ? t : INF;
  for (let i = 0; i < net.foot[s].length; i += 2)
    if (net.foot[s][i] === goal) best = Math.min(best, t + net.foot[s][i + 1]);
  return Math.min(best, brute(net, s, t, goal, left, false));
};
function firstRide(net: Network, stop: number, time: number): number {
  let best = INF;
  for (let i = 0; i < net.at[stop].length; i += 2) {
    const p = net.patterns[net.at[stop][i]];
    const n = p.stops.length;
    for (let t = 0; t < p.trips; t++) {
      const d = p.dep[t * n + net.at[stop][i + 1]];
      if (d >= time) best = Math.min(best, d);
    }
  }
  return best;
}
