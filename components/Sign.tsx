"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { message, pagesFor, ROWS } from "@/lib/flipdot/pages";
import { FlipSign } from "@/lib/flipdot/sign";
import { clatter } from "@/lib/flipdot/sound";
import type { Departure } from "@/lib/types";
import { minutesTo } from "@/lib/words";

const colsFor = (w: number) => (w > 900 ? 168 : w > 620 ? 144 : w > 430 ? 112 : 100);

export function clockOf(unix: number) {
  return new Date(unix * 1000).toLocaleTimeString("en-CA", {
    timeZone: "America/Toronto",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

type Props = { dep: Departure | null; now: number; loading?: boolean };

export function Sign({ dep, now, loading }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sign = useRef<FlipSign | null>(null);
  const [cols, setCols] = useState(0);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const see = new ResizeObserver(() => setCols(colsFor(el.clientWidth)));
    see.observe(el);
    return () => see.disconnect();
  }, []);

  useEffect(() => {
    if (!cols || !canvas.current || !box.current) return;
    const s = new FlipSign(canvas.current, { cols, rows: ROWS, onFlip: clatter });
    s.instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.resize(box.current.clientWidth);
    sign.current = s;
    const see = new ResizeObserver(() => box.current && s.resize(box.current.clientWidth));
    see.observe(box.current);
    return () => {
      see.disconnect();
      s.destroy();
      sign.current = null;
    };
  }, [cols]);

  const mins = dep ? minutesTo(dep, now) : null;
  const pages = useMemo(() => {
    if (!cols) return [];
    if (!dep) return [message([loading ? "one sec" : "no buses", loading ? "" : "rn"].filter(Boolean), cols)];
    return pagesFor(
      {
        route: dep.route,
        to: dep.to,
        via: dep.via,
        mins: mins !== null && mins < 100 ? mins : null,
        clock: clockOf(dep.est),
        cancelled: dep.status === "cancelled",
      },
      cols,
    );
  }, [cols, dep, mins, loading]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: start over on page 1 when the bus changes
  useEffect(() => setPage(0), [dep?.id]);

  useEffect(() => {
    if (pages.length) sign.current?.show(pages[page % pages.length]);
  }, [pages, page]);

  useEffect(() => {
    if (pages.length < 2) return;
    const t = setInterval(() => setPage((p) => p + 1), 4200);
    return () => clearInterval(t);
  }, [pages.length]);

  return (
    <div ref={box} style={{ lineHeight: 0, aspectRatio: `${cols || 168} / ${ROWS}` }}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={dep ? `${dep.route} to ${dep.to}, ${clockOf(dep.est)}` : "Bus sign"}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}
