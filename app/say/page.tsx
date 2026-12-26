import type { Metadata } from "next";
import { Say } from "@/components/Say";
import { readSaying, sayingQuery } from "@/lib/flipdot/custom";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const s = readSaying(await searchParams);
  const said = [s.route, s.words].filter(Boolean).join(" ").trim();
  return {
    title: said ? `"${said}" on a bus` : "Make the bus say something",
    description: "Type anything, get it on a flip-dot bus sign.",
    alternates: { canonical: "/say" },
    openGraph: {
      images: [{ url: `/say/card?${sayingQuery(s) || "n=66&t=your+text+here"}`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Page({ searchParams }: Props) {
  return <Say initial={readSaying(await searchParams)} />;
}
