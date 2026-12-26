import "server-only";
import davis from "@/data/board-davis.json";
import hmc from "@/data/board-hmc.json";
import trafalgar from "@/data/board-trafalgar.json";
import hops from "@/data/hops.json";
import { assemble, type LiveMap } from "./board";
import type { AgencyId, CampusId } from "./campuses";
import { AGENCIES } from "./campuses";
import { nextHops, type Trip } from "./hops";
import { getLive } from "./realtime/feeds";
import type { Board, BoardData, HopsData } from "./types";

const BOARDS = { davis, hmc, trafalgar } as unknown as Record<CampusId, BoardData>;
const nowSec = () => Math.floor(Date.now() / 1000);

async function getAllLive(agencies: AgencyId[]) {
  const live: LiveMap = {};
  const feeds: Board["feeds"] = {};
  await Promise.all(
    agencies.map(async (a) => {
      const r = await getLive(a);
      live[a] = r.live;
      feeds[a] = r.state;
    }),
  );
  return { live, feeds };
}

export async function getBoard(campus: CampusId): Promise<Board> {
  const data = BOARDS[campus];
  const agencies = [...new Set(data.routes.map((r) => r.a))].filter((a) => AGENCIES[a].live);
  const { live, feeds } = await getAllLive(agencies);
  return { ...assemble(data, live, nowSec()), feeds };
}

export async function getHops(from: CampusId, to: CampusId): Promise<{ now: number; trips: Trip[] }> {
  const { live } = await getAllLive(["brampton", "miway", "oakville"]);
  const now = nowSec();
  return { now, trips: nextHops(hops as unknown as HopsData, `${from}>${to}`, live, now) };
}

export function paintOf(campus: CampusId, agency: AgencyId, route: string): { color: string; ink: string } {
  const r = BOARDS[campus].routes.find((x) => x.a === agency && x.n === route);
  return { color: r?.c ?? AGENCIES[agency].color, ink: r?.i ?? AGENCIES[agency].ink };
}
