import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Home } from "@/components/Home";
import { CAMPUSES, isCampus } from "@/lib/campuses";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ campus: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { campus } = await params;
  if (!isCampus(campus)) return {};
  const c = CAMPUSES[campus];
  return {
    title: `Headsign · live buses at ${c.name} campus`,
    description: `Next buses leaving Sheridan's ${c.name} campus in ${c.city}, live.`,
    alternates: { canonical: `/${campus}` },
  };
}

export default async function Page({ params }: Props) {
  const { campus } = await params;
  if (!isCampus(campus)) notFound();
  return <Home campus={campus} />;
}
