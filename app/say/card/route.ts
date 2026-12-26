import { card } from "@/lib/flipdot/card";
import { readSaying } from "@/lib/flipdot/custom";

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const png = card(readSaying({ n: q.get("n"), t: q.get("t"), bus: q.get("bus") }));
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" },
  });
}
