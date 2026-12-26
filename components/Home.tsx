import { App } from "@/components/App";
import type { CampusId } from "@/lib/campuses";
import { getBoard, getHops } from "@/lib/server";
import { getSky } from "@/lib/sky";

export async function Home({ campus }: { campus: CampusId }) {
  const [board, sky, trips] = await Promise.all([
    getBoard(campus),
    getSky(),
    getHops(campus, campus === "trafalgar" ? "davis" : "trafalgar"),
  ]);
  return <App initial={{ ...board, sky: sky?.[campus] ?? null }} trips={trips} />;
}
