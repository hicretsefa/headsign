import { type Bitmap, big, blank, blit, measure, text } from "./font.ts";
import { pagesFor, ROWS, type SignInput } from "./pages.ts";

export type WallInput = { name: string; clock: string; weather: string; rows: SignInput[] };

const HEAD = 11;
const GAP = 4;

/** how many dots fit on this screen. sideways phones, tvs and normal phones all get their own density */
export function wallGrid(width: number, height: number): { cols: number; rows: number } {
  const shape = width / height;
  const cols = shape > 1.35 ? 192 : shape > 0.8 ? 144 : 100;
  return { cols, rows: Math.max(HEAD + ROWS, Math.floor((height / width) * cols)) };
}

/** the whole wall as one big bitmap: a header line and then as many buses as we can stack */
export function wallPage(s: WallInput, cols: number, rows: number, page: number): Bitmap {
  const b = blank(cols, rows);
  const each = ROWS + GAP;
  const count = Math.max(1, Math.floor((rows - HEAD + GAP) / each));
  // spread whats left so it doesnt all hug the top
  const spare = rows - HEAD - count * each + GAP;
  const top = HEAD + Math.floor(spare / 2);

  const clock = text(s.clock);
  blit(b, text(s.name.toUpperCase()), 2, 2);
  blit(b, clock, cols - clock.w - 2, 2);
  const sky = s.weather.toUpperCase();
  const left = 2 + measure(s.name.toUpperCase());
  const mid = Math.floor((cols - measure(sky)) / 2);
  if (mid > left + 6 && mid + measure(sky) < cols - clock.w - 8) blit(b, text(sky), mid, 2);

  const list = s.rows.slice(0, count);
  const routeCol = Math.max(0, ...list.map((r) => big(r.route).w)); // so the names line up
  list.forEach((r, i) => {
    const pages = pagesFor(r, cols, routeCol);
    blit(b, pages[page % pages.length], 0, top + i * each);
  });
  if (!s.rows.length) {
    const t = text("NO BUSES RN");
    blit(b, t, Math.floor((cols - t.w) / 2), Math.floor(rows / 2) - 3);
  }
  return b;
}
