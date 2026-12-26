import type { AgencyId, CampusId } from "./campuses.ts";

export type LateRoute = {
  agency: AgencyId;
  route: string;
  color: string;
  ink: string;
  n: number;
  median: number; // seconds
  fine: number; // 0..1, left between 1 early and 3 late
  bins: number[]; // departures per minute, starting at FIRST_BIN
};
export type Late = { since: string; seen: number; routes: LateRoute[] };

export const FIRST_BIN = -3;
export const LAST_BIN = 12; // everything later than this piles up here

// the publishable key is meant to be public. the only thing it can do here is call headsign_punctuality()
const URL_ = process.env.SUPABASE_URL ?? "https://lmadtqswztlycxhrlfmy.supabase.co";
const KEY = process.env.SUPABASE_KEY ?? "sb_publishable_BtA-iVjigWEHLoj5lnDjJg_KjTKlFaG";

export async function getLate(campus: CampusId): Promise<Late | null> {
  if (!KEY) return null;
  try {
    const res = await fetch(`${URL_}/rest/v1/rpc/headsign_punctuality`, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ for_campus: campus }),
      signal: AbortSignal.timeout(6000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // free tier naps sometimes. the section just doesnt show up
  }
}

export function usually(median: number): string {
  const m = Math.round(median / 60);
  if (m <= -1) return `Usually ${-m} min early`;
  if (m === 0) return "Usually on time";
  return `Usually ${m} min late`;
}
