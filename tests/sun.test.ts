import { describe, expect, it } from "vitest";
import { lightFor, sunHeight } from "../lib/sun.ts";

const at = (iso: string) => sunHeight(Date.parse(iso) / 1000, 43.6559, -79.7387);

describe("sun", () => {
  it("is where it should be over brampton", () => {
    // noon-ish on the solstices: 90 - 43.66 +- 23.44
    expect(at("2026-06-21T17:20:00Z")).toBeCloseTo(69.8, 0);
    expect(at("2026-12-21T17:17:00Z")).toBeCloseTo(22.9, 0);
  });
  it("sets around 4:47pm in late december", () => {
    expect(at("2026-12-26T21:30:00Z")).toBeGreaterThan(0);
    expect(at("2026-12-26T22:00:00Z")).toBeLessThan(0);
  });
  it("names the light", () => {
    expect([lightFor(40), lightFor(4), lightFor(-3), lightFor(-20)]).toEqual(["day", "low", "dusk", "night"]);
  });
});
