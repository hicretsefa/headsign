import { CAMPUS_IDS } from "@/lib/campuses";
import { getBoard } from "@/lib/server";

/** whats leaving right now and how late it is. the database asks for this every 2 min, see supabase/schema.sql */
export async function GET() {
  const boards = await Promise.all(CAMPUS_IDS.map(getBoard));
  const now = boards[0].now;
  const rows = boards.flatMap((b) =>
    b.departures
      .filter((d) => d.status === "live" && d.est - now < 170)
      .map((d) => [b.campus, d.id, d.agency, d.route, d.sched, d.est - d.sched]),
  );
  return Response.json({ at: now, rows }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=30" } });
}
