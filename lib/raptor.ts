// RAPTOR (Delling, Pajor, Werneck 2012). finds the best trips between two places without ever
// building a graph: it just scans whole bus routes, one extra ride per round.
//
// this is the "range" version: instead of one departure time it answers for the entire day in a
// single go. it walks departures from latest to earliest and never clears its labels, so an early
// departure only survives if it really gets you there sooner than leaving later would.

export const INF = 0x7fffffff;

export type Pattern = {
  /** stop indexes in order. every trip in the pattern visits exactly these */
  stops: Int32Array;
  /** trips * stops, sorted so trip 0 leaves first */
  dep: Int32Array;
  arr: Int32Array;
  trips: number;
};

export type Network = {
  stops: number;
  patterns: Pattern[];
  /** for each stop, flat list of [pattern, position, pattern, position, ...] */
  at: Int32Array[];
  /** for each stop, flat list of [other stop, seconds, ...] */
  foot: Int32Array[];
};

export type Ride = { pattern: number; trip: number; from: number; to: number }; // from/to are positions
export type Found = { depart: number; arrive: number; rides: Ride[] };
export type Access = { stop: number; walk: number };

export function buildNetwork(stops: number, patterns: Pattern[], walks: [number, number, number][]): Network {
  const at: number[][] = Array.from({ length: stops }, () => []);
  patterns.forEach((p, i) => {
    // last stop is useless for boarding
    for (let k = 0; k < p.stops.length - 1; k++) at[p.stops[k]].push(i, k);
  });
  const foot: number[][] = Array.from({ length: stops }, () => []);
  for (const [a, b, sec] of walks) {
    foot[a].push(b, sec);
    foot[b].push(a, sec);
  }
  return {
    stops,
    patterns,
    at: at.map((x) => Int32Array.from(x)),
    foot: foot.map((x) => Int32Array.from(x)),
  };
}

/** first trip you can still catch at this position, or -1 */
function earliest(p: Pattern, pos: number, time: number, before: number): number {
  const n = p.stops.length;
  let lo = 0;
  let hi = before;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (p.dep[mid * n + pos] >= time) hi = mid;
    else lo = mid + 1;
  }
  return lo < before ? lo : -1;
}

export function profile(
  net: Network,
  from: Access[],
  to: Access[],
  opt: { start: number; end: number; maxRides?: number; changeTime?: number },
): Found[] {
  const K = opt.maxRides ?? 3;
  const change = opt.changeTime ?? 60;
  const S = net.stops;

  // tau[k][s] = earliest time you can be standing at s after at most k rides
  const tau = Array.from({ length: K + 1 }, () => new Int32Array(S).fill(INF));
  // how we got there. ride: pattern/trip/board/alight. walk: came from another stop on foot
  const via = Array.from({ length: K + 1 }, () => new Int32Array(S * 4).fill(-1));
  const walkedFrom = Array.from({ length: K + 1 }, () => new Int32Array(S).fill(-1));
  const bestAtTarget = new Int32Array(K + 1).fill(INF);

  const leave = new Set<number>();
  for (const a of from) {
    const list = net.at[a.stop];
    for (let i = 0; i < list.length; i += 2) {
      const p = net.patterns[list[i]];
      const n = p.stops.length;
      for (let t = 0; t < p.trips; t++) {
        const d = p.dep[t * n + list[i + 1]] - a.walk;
        if (d >= opt.start && d <= opt.end) leave.add(d);
      }
    }
  }

  const out: Found[] = [];
  const queue = new Int32Array(net.patterns.length).fill(-1);

  for (const t0 of [...leave].sort((a, b) => b - a)) {
    let marked = new Set<number>();
    for (const a of from) {
      const t = t0 + a.walk;
      if (t < tau[0][a.stop]) {
        tau[0][a.stop] = t;
        marked.add(a.stop);
      }
    }

    for (let k = 1; k <= K && marked.size; k++) {
      const prev = tau[k - 1];
      const cur = tau[k];
      const touched: number[] = [];
      for (const s of marked) {
        const list = net.at[s];
        for (let i = 0; i < list.length; i += 2) {
          const p = list[i];
          if (queue[p] === -1) {
            queue[p] = list[i + 1];
            touched.push(p);
          } else if (list[i + 1] < queue[p]) queue[p] = list[i + 1];
        }
      }

      const byRide = new Set<number>();
      for (const pi of touched) {
        const p = net.patterns[pi];
        const n = p.stops.length;
        let trip = -1;
        let board = -1;
        for (let pos = queue[pi]; pos < n; pos++) {
          const s = p.stops[pos];
          if (trip !== -1) {
            const arr = p.arr[trip * n + pos];
            if (arr < cur[s] && arr < bestAtTarget[k]) {
              cur[s] = arr;
              via[k].set([pi, trip, board, pos], s * 4);
              walkedFrom[k][s] = -1;
              byRide.add(s);
            }
          }
          // could we have caught an earlier one here? need a bit of time to change buses
          const ready = prev[s] === INF ? INF : prev[s] + (k > 1 ? change : 0);
          if (ready !== INF && (trip === -1 || ready <= p.dep[trip * n + pos])) {
            const e = earliest(p, pos, ready, trip === -1 ? p.trips : trip);
            if (e !== -1) {
              trip = e;
              board = pos;
            }
          }
        }
        queue[pi] = -1;
      }

      marked = new Set(byRide);
      const landed = [...byRide].map((s) => [s, cur[s]] as const);
      for (const [s, t] of landed) {
        const f = net.foot[s];
        for (let i = 0; i < f.length; i += 2) {
          const there = t + f[i + 1];
          if (there < cur[f[i]] && there < bestAtTarget[k]) {
            cur[f[i]] = there;
            walkedFrom[k][f[i]] = s;
            marked.add(f[i]);
          }
        }
      }

      let end: Access | null = null;
      for (const a of to) {
        const t = cur[a.stop] === INF ? INF : cur[a.stop] + a.walk;
        if (t < bestAtTarget[k]) {
          bestAtTarget[k] = t;
          end = a;
        }
      }
      if (end) {
        // more rides only makes sense if its faster
        for (let j = k + 1; j <= K; j++) {
          if (bestAtTarget[k] < bestAtTarget[j]) bestAtTarget[j] = bestAtTarget[k];
        }
        const rides = trace(net, via, walkedFrom, k, end.stop);
        if (rides) out.push({ depart: t0, arrive: bestAtTarget[k], rides });
      }
    }
  }
  return out.reverse();
}

function trace(net: Network, via: Int32Array[], walkedFrom: Int32Array[], k: number, stop: number): Ride[] | null {
  const rides: Ride[] = [];
  let s = stop;
  for (let r = k; r > 0; r--) {
    if (walkedFrom[r][s] !== -1) s = walkedFrom[r][s];
    const [pattern, trip, from, to] = via[r].subarray(s * 4, s * 4 + 4);
    if (pattern === -1) return null;
    rides.push({ pattern, trip, from, to });
    s = net.patterns[pattern].stops[from];
  }
  return rides.reverse();
}
