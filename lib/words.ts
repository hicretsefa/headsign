import type { Departure } from "./types";

export const minutesTo = (d: Pick<Departure, "est">, now: number) => Math.floor((d.est - now) / 60);

/** the small text next to a bus. keeps it honest about what we actually know */
export function statusText(d: Departure): { text: string; tone: "good" | "late" | "dim" | "bad" } {
  if (d.status === "cancelled") return { text: "cancelled", tone: "bad" };
  const diff = Math.round((d.est - d.sched) / 60);
  if (d.status === "live") {
    if (diff >= 2) return { text: `${diff} min late`, tone: "late" };
    if (diff <= -2) return { text: `${-diff} min early`, tone: "good" };
    return { text: "on time", tone: "good" };
  }
  if (d.status === "inbound") {
    return diff >= 2 ? { text: `${diff} min late`, tone: "late" } : { text: "bus on its way", tone: "good" };
  }
  return { text: d.ghost ? "no signal yet" : "timetable", tone: "dim" };
}

/** first bus you can still make on foot. falls back to whatever is next */
export function catchable(list: Departure[], walk: number | null, now: number): Departure | null {
  const ok = list.filter((d) => d.status !== "cancelled");
  return ok.find((d) => d.est - (walk ?? d.walk) * 60 >= now) ?? ok[0] ?? list[0] ?? null;
}

export function nudge(d: Departure | null, walk: number, now: number): string {
  if (!d) return "Nothing's running right now.";
  if (d.status === "cancelled") return `The ${d.route} got cancelled. Pick another one.`;
  const left = Math.floor((d.est - walk * 60 - now) / 60);
  if (left > 60) return `The ${d.route} is ages away. Go eat something.`;
  const min = `${left}\u00a0min`; // a line that starts with "min" looks silly
  if (left > 12) return `You've got ${min} before you have to leave.`;
  if (left > 2) return `Leave in ${min} for the ${d.route}.`;
  if (left > 0) return `Grab your bag. ${min}.`;
  if (left === 0) return `Leave now for the ${d.route}.`;
  if (left >= -3) return `The ${d.route} is doable if you run.`;
  return `You won't make the ${d.route}.`;
}
