import { CAMPUSES, isCampus } from "@/lib/campuses";
import { readSaying, SAY, sayingPages } from "@/lib/flipdot/custom";
import { message, pagesFor } from "@/lib/flipdot/pages";
import { busTop } from "@/lib/flipdot/svg";
import { getBoard } from "@/lib/server";
import { clock } from "@/lib/time";

// /sign.svg?campus=davis&n=hi&t=im+hicret. the next two buses as a picture, for readmes.
// n and t are optional and mean the same as on /say
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const asked = q.get("campus");
  const campus = isCampus(asked) ? asked : "davis";
  const say = readSaying({ n: q.get("n"), t: q.get("t") });

  const board = await getBoard(campus);
  const next = board.departures.filter((d) => d.status !== "cancelled" && d.est > board.now + 60).slice(0, 2);
  const hello = say.route.trim() || say.words.trim() ? sayingPages(say) : [];
  // clock times and not minutes, nobody knows how long the picture stays open
  const buses = next.flatMap((d) =>
    pagesFor({ route: d.route, to: d.to, via: d.via, mins: null, clock: clock(d.est), cancelled: false }, SAY.cols),
  );
  const pages = [...hello, ...(buses.length ? buses : [message(["No buses rn"], SAY.cols)])];

  return new Response(busTop(pages, CAMPUSES[campus], hello.length), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
    },
  });
}
