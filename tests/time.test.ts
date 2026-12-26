import { describe, expect, it } from "vitest";
import { addDays, clock, hhmm, parseGtfsTime, serviceStart, ymd } from "../lib/time.ts";

describe("gtfs time", () => {
  it("reads times past midnight", () => {
    expect(parseGtfsTime("25:10:00")).toBe(90600);
    expect(parseGtfsTime(" 6:05:30".trim())).toBe(21930);
    expect(hhmm(90600)).toBe("01:10");
  });

  it("a 1:10am bus on friday's timetable really runs on saturday", () => {
    const t = serviceStart("20261218") + parseGtfsTime("25:10:00");
    expect(ymd(t)).toBe("20261219");
    expect(clock(t)).toBe("01:10");
  });

  it("8am is 8am on normal days and on both clock change days", () => {
    // nov 1 2026 has 25 hours, mar 14 2027 has 23
    for (const day of ["20260715", "20261101", "20261226", "20270314"]) {
      expect(clock(serviceStart(day) + 8 * 3600)).toBe("08:00");
    }
  });

  it("knows what day it is in toronto, not in utc", () => {
    expect(ymd(Date.UTC(2026, 11, 27, 3) / 1000)).toBe("20261226");
    expect(addDays("20261231", 1)).toBe("20270101");
    expect(addDays("20270301", -1)).toBe("20270228");
  });
});
