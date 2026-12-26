import type { Metadata } from "next";
import { Say } from "@/components/Say";

export const metadata: Metadata = { title: "Not in service" };

export default function NotFound() {
  return <Say lost initial={{ route: "404", words: "not in service", bus: "davis" }} />;
}
