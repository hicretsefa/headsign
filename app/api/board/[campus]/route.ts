import { isCampus } from "@/lib/campuses";
import { getBoard } from "@/lib/server";
import { getSky } from "@/lib/sky";

export async function GET(_req: Request, { params }: { params: Promise<{ campus: string }> }) {
  const { campus } = await params;
  if (!isCampus(campus)) return Response.json({ error: "no such campus" }, { status: 404 });
  const [board, sky] = await Promise.all([getBoard(campus), getSky()]);
  return Response.json(
    { ...board, sky: sky?.[campus] ?? null },
    {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=10, stale-while-revalidate=20",
        // its all public data, so other pages can have it too. my portfolio does
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
}
