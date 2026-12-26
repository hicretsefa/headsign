import { isCampus } from "@/lib/campuses";
import { getHops } from "@/lib/server";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const from = q.get("from");
  const to = q.get("to");
  if (!isCampus(from) || !isCampus(to) || from === to) {
    return Response.json({ error: "need two different campuses" }, { status: 400 });
  }
  return Response.json(await getHops(from, to), {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=20, stale-while-revalidate=40" },
  });
}
