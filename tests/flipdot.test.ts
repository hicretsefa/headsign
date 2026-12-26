import { describe, expect, it } from "vitest";
import { type Bitmap, big, double, measure, text, wrap } from "../lib/flipdot/font.ts";
import { pagesFor } from "../lib/flipdot/pages.ts";

const show = (b: Bitmap) =>
  Array.from({ length: b.h }, (_, y) => [...b.on.slice(y * b.w, (y + 1) * b.w)].map((x) => (x ? "#" : ".")).join(""));

describe("flip-dot font", () => {
  it("every glyph is a proper rectangle", () => {
    for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÜÖÉ .,:-'/&+!?()>°") {
      const g = text(ch);
      expect(g.on.length, ch).toBe(g.w * 7);
      expect(
        show(g).every((r) => r.length === g.w),
        ch,
      ).toBe(true);
    }
  });

  it("writes a word", () => {
    expect(show(text("GO"))).toEqual(
      [".###..###.", "#...##...#", "#....#...#", "#.####...#", "#...##...#", "#...##...#", ".###..###."].map(
        (r) => `${r.slice(0, 5)}.${r.slice(5)}`,
      ),
    );
  });

  it("lowercase and accents come out as caps", () => {
    expect(show(text("züm"))).toEqual(show(text("ZÜM")));
  });

  it("doubling keeps straight lines straight", () => {
    const b = double(text("I"));
    expect([b.w, b.h]).toEqual([6, 14]);
    expect(show(b)[6]).toBe("..##..");
  });

  it("wraps on words", () => {
    expect(wrap("HUMBER COLLEGE", 45, 2)).toEqual(["HUMBER", "COLLEGE"]);
    expect(measure("HUMBER COLLEGE")).toBeGreaterThan(45);
  });

  it("nothing hangs off the edge at any sign width we use", () => {
    for (const cols of [96, 112, 128, 160, 176]) {
      for (const route of ["1", "66", "511C"]) {
        const dep = {
          route,
          to: "Winston Churchill/Dundas",
          via: "Upper Middle & Sheridan",
          clock: "16:28",
          cancelled: false,
        };
        for (const mins of [0, 7, 58, null]) {
          for (const p of pagesFor({ ...dep, mins }, cols)) {
            expect(p.w).toBe(cols);
            expect(p.on.some(Boolean)).toBe(true);
          }
        }
        expect(big(route).w).toBeLessThan(cols / 2);
      }
    }
  });
});
