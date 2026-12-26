import type { AgencyId } from "./campuses.ts";

// four agencies, four totally different ideas of what goes in "trip_headsign":
//   brampton   511C ZUM STEELES EAST
//   miway      66 S Mclaughlin To City Centre
//   oakville   To Church & Dunn via Oakville GO   (or sometimes just BRONTE GO)
//   go         56 - DC Oshawa GO
// this turns all of it into { route, to, via }

export type Sign = { route: string; to: string; via: string };

const FIX: [RegExp, string][] = [
  [/\bZum\b/g, "Züm"],
  [/\bMclaughlin\b/g, "McLaughlin"],
  [/\bMcdowell\b/g, "McDowell"],
  [/\bGo\b/g, "GO"],
  [/\bUtm\b/g, "UTM"],
  [/\bGtt\b/g, "Gore Terminal"],
  [/\bFccc\b/g, "FCCC"],
  [/\bSs\b/g, "SS"],
  [/\bCc\b/g, "CC"],
  [/\bJoan Of Arc\b/g, "Joan of Arc"],
  [/\bWinst\.\s?Churchill\b/g, "Winston Churchill"],
  [/\bU Of\b/g, "U of"],
  [/\bDC Oshawa GO\b/gi, "Oshawa GO"],
  [/\bHwy\. 407 Bus Term\b/g, "Hwy 407 Terminal"],
  [/\bHighway 407\b/g, "Hwy 407"],
  [/\bRichmond Hill Ctr\b/g, "Richmond Hill Centre"],
  [/\bAm\b/g, "AM"],
  [/\bPm\b/g, "PM"],
];

function title(s: string): string {
  const shouting = s === s.toUpperCase();
  let out = (shouting ? s.toLowerCase() : s)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s/&(.-])([a-zü])/g, (_, a, b) => a + b.toUpperCase());
  out = out.replace(/ (Of|Via|And|At|To|The)\b/g, (m) => m.toLowerCase());
  for (const [re, to] of FIX) out = out.replace(re, to);
  return out;
}

const DIR: Record<string, string> = {
  NORTH: "north",
  SOUTH: "south",
  EAST: "east",
  WEST: "west",
  NORTHBOUND: "north",
  SOUTHBOUND: "south",
  EASTBOUND: "east",
  WESTBOUND: "west",
  NB: "north",
  SB: "south",
  EB: "east",
  WB: "west",
};

export function parseHeadsign(
  agency: AgencyId,
  raw: string,
  routeShort: string,
  routeName: string,
  lastStop: string,
): Sign {
  const s = raw.replace(/\s+/g, " ").trim();

  if (agency === "brampton") {
    // "11D STEELES EB - GATE". the sign never says where it ends up, so use the last stop
    const m = s.match(/^(\w+)\s+(.*)$/);
    const route = m?.[1] ?? routeShort;
    const words = (m?.[2] ?? routeName).split(/[\s-]+/);
    const at = words.findIndex((w) => DIR[w]);
    const street = title((at > 0 ? words.slice(0, at) : words).join(" "));
    const dir = at > 0 ? ` ${DIR[words[at]]}` : "";
    return { route, to: cleanStop(lastStop), via: street + dir };
  }

  if (agency === "miway") {
    const m = s.match(/^(\w+)\s+(?:[NSEWL]\s+)?(?:Express\s+)?(.*?)(?:\s+To\s+(.*))?$/i);
    const route = m?.[1] ?? routeShort;
    const via = title(m?.[2] || routeName).replace(/ Exp$/, " Express");
    return { route, to: m?.[3] ? title(m[3]) : cleanStop(lastStop), via };
  }

  if (agency === "go") {
    const m = s.match(/^(\w+)\s+-\s+(.*)$/);
    return { route: m?.[1] ?? routeShort, to: title(m?.[2] ?? s), via: "GO bus" };
  }

  // oakville
  const m = s.replace(/^to\s+/i, "").match(/^(.*?)(?:\s+via\s+(.*))?$/i);
  const to = title((m?.[1] ?? s).replace(/ only$/i, "").replace(/\//g, " / ")).replace(" / ", "/");
  const via = m?.[2] ? title(m[2]) : routeName;
  // nobody knows what "Church & Dunn" is. everybody knows oakville go
  if (/ GO$/.test(via)) return { route: routeShort, to: via, via: `then ${to}` };
  return { route: routeShort, to, via };
}

/** stop names are written for a database not for people. squash the worst of it */
export function cleanStop(name: string): string {
  let s = title(name)
    .replace(/\b(Bus |Transit )?(Terminal|Term)\b.*$/i, "Terminal")
    .replace(/\bGO Station\b.*$/, "GO")
    .replace(/\s+Route \d.*$/i, "")
    .replace(/\s+(Drop Off|Unloading|Arrivals?|Layby.*)$/i, "")
    .replace(/\s*\((?!.*Sheridan).*\)$/, "")
    .replace(/\s+[NSEW]\/of\s+/gi, " near ")
    .replace(/\s+(btwn|between)\b.*$/i, "")
    .replace(/\bBrampton Gateway\b/, "Gateway")
    .replace(/^Trafalgar Rd\.? [@/] (Hwy\.? 407)/, "Hwy 407")
    .replace(/\bGO Carpool\b/, "Carpool")
    .replace(/\s+Platform \w+$/i, "")
    .replace(/ [+@] /g, " / ")
    .replace(/\s*-\s*$/, "")
    .trim();
  if (/^sheridan college/i.test(s)) s = "Sheridan College";
  return s;
}
