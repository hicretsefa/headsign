// the only hand-written data in the app. everything else comes out of the gtfs feeds.
//
// stop order matters: if one trip hits two of these stops we keep the FIRST one in the list,
// so put the stop people actually wait at on top.

export type AgencyId = "brampton" | "miway" | "oakville" | "go";
export type CampusId = "davis" | "hmc" | "trafalgar";

export type CampusStop = {
  agency: AgencyId;
  id: string;
  label: string;
  walk: number; // minutes from the middle of campus, walked it on the map not irl
};

export type Campus = {
  id: CampusId;
  name: string;
  plate: string;
  city: string;
  address: string;
  lat: number;
  lon: number;
  body: string; // bus paint
  stripe: string;
  ink: string; // text that sits on the paint
  stops: CampusStop[];
  // whole terminals. miway doesnt link platforms to the terminal in their feed so we match by name
  stations: { agency: AgencyId; name: string; label: string; walk: number }[];
};

export const AGENCIES: Record<
  AgencyId,
  { name: string; short: string; color: string; ink: string; live: boolean; site: string }
> = {
  brampton: {
    name: "Brampton Transit",
    short: "Brampton",
    color: "#c8202f",
    ink: "#fff",
    live: true,
    site: "https://www.brampton.ca/en/residents/transit",
  },
  miway: {
    name: "MiWay",
    short: "MiWay",
    color: "#f28c1b",
    ink: "#1a1206",
    live: true,
    site: "https://www.mississauga.ca/miway-transit/",
  },
  oakville: {
    name: "Oakville Transit",
    short: "Oakville",
    color: "#0f5ea8",
    ink: "#fff",
    live: true,
    site: "https://www.oakvilletransit.ca/",
  },
  go: {
    name: "GO Transit",
    short: "GO",
    color: "#1c7a34",
    ink: "#fff",
    live: false, // their realtime feed needs a key, so go buses are timetable only
    site: "https://www.gotransit.com/",
  },
};

export const CAMPUSES: Record<CampusId, Campus> = {
  davis: {
    id: "davis",
    name: "Davis",
    plate: "DAVIS",
    city: "Brampton",
    address: "7899 McLaughlin Rd",
    lat: 43.6559,
    lon: -79.7387,
    body: "#d2352b",
    stripe: "#f3efe6",
    ink: "#ffffff",
    stops: [
      { agency: "brampton", id: "15033001", label: "Campus terminal, west side", walk: 3 },
      { agency: "brampton", id: "15033002", label: "Campus terminal, east side", walk: 3 },
      { agency: "miway", id: "6624", label: "MiWay loop", walk: 3 },
      { agency: "brampton", id: "00018205", label: "Route 53 stop", walk: 2 },
      { agency: "miway", id: "6626", label: "McLaughlin at Sheridan College Dr", walk: 6 },
      { agency: "miway", id: "6615", label: "McLaughlin at Kingknoll", walk: 6 },
      { agency: "brampton", id: "00008510", label: "Steeles entrance", walk: 5 },
    ],
    stations: [],
  },
  hmc: {
    id: "hmc",
    name: "Hazel McCallion",
    plate: "HMC",
    city: "Mississauga",
    address: "4180 Duke of York Blvd",
    lat: 43.5911,
    lon: -79.6474,
    body: "#f0a11e",
    stripe: "#23303a",
    ink: "#1b1406",
    stops: [
      { agency: "brampton", id: "00028180", label: "City Centre Terminal", walk: 5 },
      { agency: "go", id: "00132", label: "Square One GO", walk: 6 },
      { agency: "go", id: "00133", label: "Square One GO", walk: 6 },
      { agency: "miway", id: "1428", label: "Living Arts at Prince of Wales", walk: 2 },
      { agency: "miway", id: "0577", label: "Living Arts at Prince of Wales", walk: 2 },
    ],
    stations: [
      { agency: "miway", name: "City Centre Transit Terminal Platform", label: "City Centre Terminal", walk: 5 },
    ],
  },
  trafalgar: {
    id: "trafalgar",
    name: "Trafalgar",
    plate: "TRAF",
    city: "Oakville",
    address: "1430 Trafalgar Rd",
    lat: 43.4686,
    lon: -79.6986,
    body: "#2a6fc4",
    stripe: "#f3efe6",
    ink: "#ffffff",
    stops: [
      { agency: "oakville", id: "905", label: "Campus loop", walk: 2 },
      { agency: "go", id: "00939", label: "GO stop, campus loop", walk: 2 },
    ],
    stations: [],
  },
};

export const CAMPUS_IDS = Object.keys(CAMPUSES) as CampusId[];

export const isCampus = (x: unknown): x is CampusId => typeof x === "string" && Object.hasOwn(CAMPUSES, x);
