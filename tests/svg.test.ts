import { describe, expect, it } from "vitest";
import { CAMPUSES } from "../lib/campuses.ts";
import { sayingPages } from "../lib/flipdot/custom.ts";
import { blank } from "../lib/flipdot/font.ts";
import { busTop, DARK, flipping, HOLD } from "../lib/flipdot/svg.ts";

/** plays the css by hand and reads back which dots you would see after some seconds */
function watch({ css, dots }: { css: string; dots: string }, seconds: number, w: number, h: number) {
  const total = Number(css.match(/animation:([\d.]+)s/)?.[1]);
  const frames = new Map(
    [...css.matchAll(/@keyframes (s\d+)\{(.*?)\}\}/g)].map(([, name, body]) => [
      name,
      [...`${body}}`.matchAll(/([\d.]+)%\{transform:scaleX\((\d)\)\}/g)].map(([, at, on]) => [Number(at), Number(on)]),
    ]),
  );
  const out = blank(w, h);
  for (const [, x, delay, paths] of dots.matchAll(/translate\(([\d.]+)\)" style="--d:([\d.]+)s">(.*?)<\/g>/g)) {
    const t = seconds - Number(delay);
    const at = t < 0 ? 0 : ((t % total) / total) * 100;
    for (const [, name, d] of paths.matchAll(/class="(s\d+)" d="(.*?)"/g)) {
      const list = frames.get(name) as number[][];
      const i = Math.max(
        0,
        list.findLastIndex(([p]) => p <= at),
      );
      const [a, b] = [list[i], list[i + 1] ?? list[i]];
      const width = b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]);
      if (width < 0.5) continue;
      for (const [, y] of d.matchAll(/M0 (\d+)h/g)) out.on[((Number(y) - 4) / 8) * w + (Number(x) - 4) / 8] = 1;
    }
  }
  return out;
}

const pages = [
  ...sayingPages({ route: "HI", words: "nice to meet you" }),
  ...sayingPages({ route: "4C", words: "gateway" }),
  ...sayingPages({ route: "4C", words: "17:05" }),
];

describe("the sign as a picture", () => {
  const { w, h } = pages[0];
  const svg = flipping(pages, 1);

  it("starts empty", () => {
    expect(watch(svg, 0.2, w, h).on.some(Boolean)).toBe(false);
  });

  it("shows every page when its their turn, also the second time around", () => {
    const loop = DARK + pages.length * HOLD;
    for (const round of [0, loop]) {
      pages.forEach((p, i) => {
        expect(watch(svg, round + DARK + i * HOLD + 1, w, h), `page ${i}`).toEqual(p);
        expect(watch(svg, round + DARK + (i + 1) * HOLD - 0.2, w, h), `end of page ${i}`).toEqual(p);
      });
    }
  });

  it("without animations you get the page we picked", () => {
    const base = new Map([...svg.css.matchAll(/\.(s\d+)\{transform:scaleX\((\d)\)\}/g)].map(([, s, on]) => [s, on]));
    for (const [story, on] of base) expect(on).toBe(story[2]); // "s" + page 0, page 1
  });

  it("stays small and never has more pages than it can handle", () => {
    const top = busTop([...pages, ...pages], CAMPUSES.davis);
    expect(top.length).toBeLessThan(45_000);
    expect(top).not.toMatch(/NaN|undefined/);
  });
});
