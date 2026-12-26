import { isCampus } from "@/lib/campuses";
import { getLate } from "@/lib/late";
import { paintOf } from "@/lib/server";

export async function GET(_req: Request, { params }: { params: Promise<{ campus: string }> }) {
  const { campus } = await params;
  if (!isCampus(campus)) return Response.json({ error: "no such campus" }, { status: 404 });
  const late = await getLate(campus);
  const routes = late?.routes.map((r) => ({ ...r, ...paintOf(campus, r.agency, r.route) })) ?? [];
  return Response.json(
    { since: late?.since ?? null, seen: late?.seen ?? 0, routes },
    { headers: { "Cache-Control": `public, max-age=0, s-maxage=${late ? 600 : 60}, stale-while-revalidate=3600` } },
  );
}
