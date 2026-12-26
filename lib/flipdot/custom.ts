import { type CampusId, isCampus } from "../campuses.ts";
import { type Bitmap, big, blank, blit, measure, text, wrap } from "./font.ts";

// the "write your own" sign. same thing runs in the browser and in the picture we make for link previews
export const SAY = { cols: 112, rows: 18, maxRoute: 4, maxWords: 48 };

/** bus = which campus bus it sits on, thats just the paint */
export type Saying = { route: string; words: string; bus: CampusId };

const clean = (s: unknown, max: number) =>
  typeof s === "string"
    ? [
        ...s
          .replaceAll("❤", "♥")
          .replace(/\p{C}|\u{FE0F}/gu, "")
          .replace(/\s+/g, " ")
          .trimStart(),
      ]
        .slice(0, max)
        .join("")
    : "";

export function readSaying(q: { n?: unknown; t?: unknown; bus?: unknown }): Saying {
  return {
    route: clean(q.n, SAY.maxRoute),
    words: clean(q.t, SAY.maxWords),
    bus: isCampus(q.bus) ? q.bus : "davis",
  };
}

export function sayingQuery(s: Saying): string {
  const q = new URLSearchParams();
  if (s.route.trim()) q.set("n", s.route.trim());
  if (s.words.trim()) q.set("t", s.words.trim());
  if (s.bus !== "davis") q.set("bus", s.bus);
  return q.toString();
}

const LINE = 9;

function layout({ route, words }: Pick<Saying, "route" | "words">) {
  const num = route.trim() ? big(route.trim().toUpperCase()) : null;
  const left = num ? num.w + 6 : 0;
  const room = SAY.cols - left - 3;
  const say = words.trim().toUpperCase();
  const huge = say && big(say).w <= room ? big(say) : null;
  const lines = !say || huge ? [] : wrap(say, room, 6);
  const x = (w: number) => (num ? left + 1 : Math.floor((SAY.cols - w) / 2));
  return { num, left, room, huge, lines, x };
}

/** what the sign cycles through. 2 lines at a time, the number stays put like on the real ones */
export function sayingPages(s: Pick<Saying, "route" | "words">): Bitmap[] {
  const { num, left, room, huge, lines, x } = layout(s);
  const pages: Bitmap[] = [];
  for (let p = 0; p < Math.max(1, Math.ceil(lines.length / 2)); p++) {
    const b = blank(SAY.cols, SAY.rows);
    if (num) blit(b, num, 2, 2);
    if (huge) blit(b, huge, left + Math.floor((room - huge.w) / 2) + 1, 2);
    const two = lines.slice(p * 2, p * 2 + 2);
    two.forEach((l, i) => {
      blit(b, text(l), x(measure(l)), two.length === 1 ? 6 : 1 + i * LINE);
    });
    pages.push(b);
  }
  return pages;
}

/** everything at once, for the picture. gets taller instead of flipping pages */
export function sayingPoster(s: Pick<Saying, "route" | "words">): Bitmap {
  const { num, lines, x } = layout(s);
  if (lines.length <= 2) return sayingPages(s)[0];
  const b = blank(SAY.cols, lines.length * LINE + 1);
  if (num) blit(b, num, 2, Math.floor((b.h - num.h) / 2));
  lines.forEach((l, i) => {
    blit(b, text(l), x(measure(l)), 1 + i * LINE);
  });
  return b;
}
