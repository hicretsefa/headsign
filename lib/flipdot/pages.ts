import { type Bitmap, big, blank, blit, measure, text, wrap } from "./font.ts";

export const ROWS = 18;

export type SignInput = {
  route: string;
  to: string;
  via: string;
  /** whole minutes, or null to show the clock instead */
  mins: number | null;
  clock: string;
  cancelled: boolean;
};

// the sign has like 12 characters. nobody misses the word "terminal"
const short = (s: string) =>
  s
    .replace(/ (Terminal|Station|Town Centre|Carpool)$/, "")
    .replace("Winston Churchill", "W. Churchill")
    .replace(/ near .*$/, "")
    .replace(/ at .*$/, "")
    .toUpperCase();

function middle(b: Bitmap, lines: string[], x: number) {
  if (lines.length === 1) {
    // one word gets the big letters if theres room for it
    blit(b, text(lines[0]), x, 6);
    return;
  }
  lines.slice(0, 2).forEach((l, i) => {
    blit(b, text(l), x, 1 + i * 9);
  });
}

function rightBlock(s: SignInput): Bitmap {
  if (s.cancelled) {
    const w = measure("LLED");
    const b = blank(w, ROWS);
    blit(b, text("CANCE"), 0, 1);
    blit(b, text("LLED"), 0, 10);
    return b;
  }
  if (s.mins === null) {
    const t = big(s.clock);
    const b = blank(t.w, ROWS);
    blit(b, t, 0, 2);
    return b;
  }
  if (s.mins <= 0) {
    const t = big("DUE");
    const b = blank(t.w, ROWS);
    blit(b, t, 0, 2);
    return b;
  }
  const n = big(String(s.mins));
  const unit = text("MIN");
  const b = blank(n.w + 3 + unit.w, ROWS);
  blit(b, n, 0, 2);
  blit(b, unit, n.w + 3, 9);
  return b;
}

/** what the sign cycles through. wide signs fit it all, on phones it alternates like the real ones */
export function pagesFor(s: SignInput, cols: number, routeCol = 0): Bitmap[] {
  const route = big(s.route);
  const right = rightBlock(s);
  const x = 2 + Math.max(route.w, routeCol) + 5;
  const room = cols - x - right.w - 7;

  const page = (lines: string[] | null, side: Bitmap | null) => {
    const b = blank(cols, ROWS);
    blit(b, route, 2, 2);
    if (lines) middle(b, lines, x);
    if (side) blit(b, side, cols - side.w - 2, 0);
    return b;
  };

  const to = short(s.to);
  if (room >= 58) {
    const a = wrap(to, room, 2);
    const v = wrap(short(s.via), room, 2);
    return v.length ? [page(a, right), page(v, right)] : [page(a, right)];
  }
  return [page(wrap(to, cols - x - 2, 2), null), page(null, right)];
}

export function message(lines: string[], cols: number): Bitmap {
  const b = blank(cols, ROWS);
  const list = lines.flatMap((l) => wrap(l.toUpperCase(), cols - 4, 2)).slice(0, 2);
  list.forEach((l, i) => {
    const t = text(l);
    blit(b, t, Math.floor((cols - t.w) / 2), list.length === 1 ? 5 : 1 + i * 9);
  });
  return b;
}
