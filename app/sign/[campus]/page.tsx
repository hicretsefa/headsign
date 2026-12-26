import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Wall } from "@/components/Wall";
import { CAMPUSES, isCampus } from "@/lib/campuses";
import { getBoard } from "@/lib/server";
import { getSky } from "@/lib/sky";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ campus: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { campus } = await params;
  if (!isCampus(campus)) return {};
  return {
    title: `Wall sign, ${CAMPUSES[campus].name}`,
    description: `A fullscreen flip-dot board for ${CAMPUSES[campus].name}. Put it on a spare monitor.`,
    alternates: { canonical: `/sign/${campus}` },
  };
}

export default async function Page({ params }: Props) {
  const { campus } = await params;
  if (!isCampus(campus)) notFound();
  const [board, sky] = await Promise.all([getBoard(campus), getSky()]);
  return <Wall initial={{ ...board, sky: sky?.[campus] ?? null }} />;
}
