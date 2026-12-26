import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { card } from "../lib/flipdot/card.ts";
import { readSaying, SAY, sayingPages, sayingPoster, sayingQuery } from "../lib/flipdot/custom.ts";
import { wallGrid, wallPage } from "../lib/flipdot/wall.ts";

const lit = (b: { on: Uint8Array }) => b.on.reduce((n, x) => n + x, 0);

describe("write your own sign", () => {
  it("survives whatever people put in the url", () => {
    expect(readSaying({})).toEqual({ route: "", words: "", bus: "davis" });
    expect(readSaying({ n: ["a", "b"], t: 5, bus: "__proto__" })).toEqual({ route: "", words: "", bus: "davis" });
    expect(readSaying({ n: "123456", t: "x".repeat(500) }).words.length).toBe(SAY.maxWords);
    expect(readSaying({ n: "123456" }).route).toBe("1234");
    expect(readSaying({ t: "hi\u0000\n\u202Emom" }).words).toBe("himom");
  });

  it("goes through the url and back", () => {
    const s = { route: "8AM", words: "why & how?", bus: "hmc" as const };
    expect(readSaying(Object.fromEntries(new URLSearchParams(sayingQuery(s))))).toEqual(s);
  });

  it("long ones flip between pages, short ones dont", () => {
    expect(sayingPages({ route: "", words: "hi mom" })).toHaveLength(1);
    const pages = sayingPages({ route: "8AM", words: "why did i pick this class" });
    expect(pages).toHaveLength(2);
    for (const p of pages) expect([p.w, p.h]).toEqual([SAY.cols, SAY.rows]);
  });

  it("the poster shows every line at once", () => {
    const s = { route: "8AM", words: "why did i pick this class" };
    const pages = sayingPages(s);
    const number = lit(sayingPages({ route: "8AM", words: "" })[0]);
    expect(lit(sayingPoster(s))).toBe(pages.reduce((n, p) => n + lit(p) - number, number));
  });

  it("makes a real png", () => {
    const png = card({ route: "66", words: "tim hortons", bus: "hmc" });
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    const at = png.indexOf("IDAT");
    const data = png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4));
    expect(inflateSync(data).length).toBe((1200 * 3 + 1) * 630);
  });
});

describe("wall sign", () => {
  const bus = {
    route: "511",
    to: "Humber College Terminal",
    via: "Züm Steeles west",
    mins: 4,
    clock: "17:20",
    cancelled: false,
  };

  it("fits tvs, laptops and phones", () => {
    for (const [w, h] of [
      [1920, 1080],
      [1366, 768],
      [390, 844],
      [844, 390],
      [1080, 1920],
      [600, 200],
    ]) {
      const { cols, rows } = wallGrid(w, h);
      const p = wallPage(
        { name: "Davis", clock: "17:16", weather: "2° clear", rows: Array(14).fill(bus) },
        cols,
        rows,
        0,
      );
      expect([p.w, p.h]).toEqual([cols, rows]);
      expect(lit(p)).toBeGreaterThan(200);
      expect(Math.abs(rows / cols - h / w)).toBeLessThan(0.3);
    }
  });

  it("says something when theres nothing", () => {
    const p = wallPage({ name: "HMC", clock: "03:10", weather: "", rows: [] }, 192, 108, 0);
    expect(lit(p)).toBeGreaterThan(100);
  });
});
