import { describe, expect, it } from "vitest";
import { eachRow, splitCsv } from "../lib/gtfs/csv.ts";
import { decode, encode, type LngLat, simplify } from "../lib/gtfs/polyline.ts";
import { cleanStop, parseHeadsign } from "../lib/headsigns.ts";

async function* lines(s: string) {
  yield* s.split("\n");
}

describe("csv", () => {
  it("handles quotes, commas and escaped quotes", () => {
    expect(splitCsv("a,b,c")).toEqual(["a", "b", "c"]);
    expect(splitCsv('1,"Queen St, east side",x')).toEqual(["1", "Queen St, east side", "x"]);
    expect(splitCsv('"say ""hi""",2')).toEqual(['say "hi"', "2"]);
  });

  it("finds columns by name and ignores the BOM go transit puts in there", async () => {
    const got: string[] = [];
    const n = await eachRow(lines("\uFEFFstop_id,stop_name\n1, Main \n\n2,Queen"), (r) =>
      got.push(`${r("stop_id")}=${r("stop_name")}${r("nope")}`),
    );
    expect(n).toBe(2);
    expect(got).toEqual(["1=Main", "2=Queen"]);
  });
});

describe("polyline", () => {
  it("survives a round trip", () => {
    const pts: LngLat[] = [
      [-79.7387, 43.6559],
      [-79.6474, 43.5911],
      [-79.6986, 43.4686],
    ];
    expect(decode(encode(pts))).toEqual(pts);
  });

  it("drops points on a straight line and keeps corners", () => {
    const line: LngLat[] = [
      [-79.7, 43.6],
      [-79.69, 43.6],
      [-79.68, 43.6],
      [-79.68, 43.61],
    ];
    expect(simplify(line, 5)).toEqual([line[0], line[2], line[3]]);
  });
});

describe("headsigns", () => {
  it("brampton: takes the destination from the last stop", () => {
    expect(
      parseHeadsign("brampton", "511C ZUM STEELES EAST", "511", "Steeles", "Humber College Terminal - Züm 511"),
    ).toEqual({ route: "511C", to: "Humber College Terminal", via: "Züm Steeles east" });
    expect(parseHeadsign("brampton", "11D STEELES EB - GATE", "11", "Steeles", "Brampton Gateway Terminal").via).toBe(
      "Steeles east",
    );
  });

  it("miway: splits street and destination", () => {
    expect(parseHeadsign("miway", "66 S Mclaughlin To City Centre", "66", "McLaughlin", "x")).toEqual({
      route: "66",
      to: "City Centre",
      via: "McLaughlin",
    });
  });

  it("go: drops the college name nobody uses", () => {
    expect(parseHeadsign("go", "56 - DC Oshawa GO", "56", "x", "x").to).toBe("Oshawa GO");
  });

  it("oakville: shows the place people know first", () => {
    expect(parseHeadsign("oakville", "To Church & Dunn via Oakville GO", "1", "Trafalgar", "x")).toEqual({
      route: "1",
      to: "Oakville GO",
      via: "then Church & Dunn",
    });
    expect(parseHeadsign("oakville", "BRONTE GO", "6", "Upper Middle", "x").to).toBe("Bronte GO");
  });

  it("cleans up stop names", () => {
    expect(cleanStop("City Centre Transit Terminal Platform L")).toBe("City Centre Terminal");
    expect(cleanStop("Trafalgar Rd. @ Hwy. 407 Park & Ride")).toBe("Hwy 407 Park & Ride");
    expect(cleanStop("Sandalwood Loop - Route 3/3A Stop")).toBe("Sandalwood Loop");
    expect(cleanStop("Mount Pleasant GO Station Route 4C Stop")).toBe("Mount Pleasant GO");
  });
});
