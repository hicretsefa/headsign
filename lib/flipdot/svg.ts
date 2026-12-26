import type { Campus } from "../campuses.ts";
import type { Bitmap } from "./font.ts";

// the sign as one svg that flips on its own, for places where you can only put an image.
// like a github readme

const CELL = 8;
export const HOLD = 2.7; // seconds per page
export const DARK = 0.5; // nothing on it for a moment, then it starts over
const FLIP = 0.14; // one disc
const SWEEP = 0.7; // first column to last column

const num = (x: number) => String(Math.round(x * 100) / 100).replace(/^0\./, ".");

/** when a dot turns. a story is what it does on every page, "101" is on, off, on */
function keyframes(story: string): string {
  const total = DARK + story.length * HOLD;
  const at = (t: number, on: string) => `${num((t / total) * 100)}%{transform:scaleX(${on})}`;
  let out = at(0, "0");
  let was = "0";
  [...story].forEach((on, i) => {
    if (on !== was) out += at(DARK + i * HOLD, was) + at(DARK + i * HOLD + FLIP, on);
    was = on;
  });
  if (was === "1") out += at(total - FLIP, "1") + at(total, "0");
  return `@keyframes s${story}{${out}}`;
}

/**
 * dots in the same column with the same story share one path, so its a few hundred paths and
 * not thousands of circles. still is the page you get when things shouldnt move
 */
export function flipping(pages: Bitmap[], still = 0): { css: string; dots: string } {
  const { w, h } = pages[0];
  const stories = new Set<string>();
  let dots = "";
  for (let x = 0; x < w; x++) {
    const paths = new Map<string, string>();
    for (let y = 0; y < h; y++) {
      const story = pages.map((p) => p.on[y * w + x]).join("");
      if (story.includes("1")) paths.set(story, `${paths.get(story) ?? ""}M0 ${(y + 0.5) * CELL}h.01`);
    }
    if (!paths.size) continue;
    dots += `<g transform="translate(${(x + 0.5) * CELL})" style="--d:${num((x / w) * SWEEP)}s">`;
    for (const [story, d] of paths) {
      stories.add(story);
      dots += `<path class="s${story}" d="${d}"/>`;
    }
    dots += "</g>";
  }
  const list = [...stories].sort();
  const time = num(DARK + pages.length * HOLD);
  const css = [
    ...list.map((s) => `.s${s}{transform:scaleX(${s[still]})}`),
    `@media (prefers-reduced-motion:no-preference){path{animation:${time}s linear var(--d) infinite backwards}`,
    ...list.map((s) => `.s${s}{animation-name:s${s}}`),
    "}",
    ...list.map(keyframes),
  ].join("");
  return { css, dots };
}

const W = 960;
const H = 214;

/** the forehead of a bus with the sign in it */
export function busTop(pages: Bitmap[], campus: Campus, still = 0): string {
  const { w, h } = pages[0];
  const { css, dots } = flipping(pages, still);
  const x = (W - w * CELL) / 2;
  const y = 54;
  const lights = [136, 384, 464, 544, 792].map((l) => `<rect x="${l}" width="32" height="24" rx="6"/>`).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img">`,
    `<title>Flip-dot sign with the next buses from ${campus.name} campus</title><style>${css}</style>`,
    `<defs><pattern id="off" width="${CELL}" height="${CELL}" patternUnits="userSpaceOnUse">`,
    `<circle cx="${CELL / 2}" cy="${CELL / 2}" r="3.44" fill="#1c1e1b"/></pattern></defs>`,
    `<g fill="#e09a2f">${lights}</g>`,
    `<path d="M0 ${H}V76a64 64 0 0 1 64-64h${W - 128}a64 64 0 0 1 64 64v${H - 76}z" fill="${campus.body}"/>`,
    `<path d="M22 ${H}V80a44 44 0 0 1 44-44h${W - 132}a44 44 0 0 1 44 44v${H - 80}z" fill="#080a0a"/>`,
    `<g transform="translate(${x} ${y})"><rect width="${w * CELL}" height="${h * CELL}" fill="url(#off)"/>`,
    `<g stroke="#e6ef3a" stroke-width="6.88" stroke-linecap="round">${dots}</g></g></svg>`,
  ].join("");
}
