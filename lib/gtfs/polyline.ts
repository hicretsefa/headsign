// google encoded polyline + douglas peucker, so route shapes are ~600 bytes instead of 40kb

export type LngLat = [number, number];

export function simplify(pts: LngLat[], meters: number): LngLat[] {
  if (pts.length < 3) return pts;
  const lat0 = (pts[0][1] * Math.PI) / 180;
  const kx = 111320 * Math.cos(lat0);
  const ky = 110540;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    const ax = pts[a][0] * kx;
    const ay = pts[a][1] * ky;
    const dx = pts[b][0] * kx - ax;
    const dy = pts[b][1] * ky - ay;
    const len2 = dx * dx + dy * dy;
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] * kx - ax;
      const py = pts[i][1] * ky - ay;
      const t = len2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > meters) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function num(v: number): string {
  let n = v < 0 ? ~(v << 1) : v << 1;
  let s = "";
  while (n >= 0x20) {
    s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
    n >>= 5;
  }
  return s + String.fromCharCode(n + 63);
}

export function encode(pts: LngLat[]): string {
  let out = "";
  let py = 0;
  let px = 0;
  for (const [lon, lat] of pts) {
    const y = Math.round(lat * 1e5);
    const x = Math.round(lon * 1e5);
    out += num(y - py) + num(x - px);
    py = y;
    px = x;
  }
  return out;
}

export function decode(s: string): LngLat[] {
  const out: LngLat[] = [];
  let i = 0;
  let y = 0;
  let x = 0;
  const next = () => {
    let r = 0;
    let shift = 0;
    let b: number;
    do {
      b = s.charCodeAt(i++) - 63;
      r |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < s.length) {
    y += next();
    x += next();
    out.push([x / 1e5, y / 1e5]);
  }
  return out;
}
