"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CAMPUS_IDS, CAMPUSES, type CampusId } from "@/lib/campuses";
import { FlipSign } from "@/lib/flipdot/sign";
import { clatter, setSound } from "@/lib/flipdot/sound";
import { wallGrid, wallPage } from "@/lib/flipdot/wall";
import { type LiveBoard, useBoard, useNow } from "@/lib/useBoard";
import { minutesTo } from "@/lib/words";
import { Close, SoundOff, SoundOn, Wall as WallIcon } from "./icons";
import { clockOf } from "./Sign";
import css from "./Wall.module.css";

const WEATHER = { clear: "clear", cloudy: "cloudy", fog: "fog", rain: "rain", snow: "snow", storm: "storm" };

export function Wall({ initial }: { initial: LiveBoard }) {
  const [campus, setCampus] = useState<CampusId>(initial.campus);
  const { board, skew } = useBoard(campus, initial);
  const now = useNow(initial.now, skew);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sign = useRef<FlipSign | null>(null);
  const [grid, setGrid] = useState<{ cols: number; rows: number } | null>(null);
  const [page, setPage] = useState(0);
  const [loud, setLoud] = useState(false);
  const [awake, setAwake] = useState(true); // controls visible
  const router = useRouter();

  useEffect(() => {
    const size = () => setGrid(wallGrid(window.innerWidth, window.innerHeight));
    size();
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, []);

  useEffect(() => {
    if (!grid || !canvas.current) return;
    const s = new FlipSign(canvas.current, { ...grid, onFlip: clatter });
    s.instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.resize(window.innerWidth);
    sign.current = s;
    return () => {
      s.destroy();
      sign.current = null;
    };
  }, [grid]);

  // only redraw when something you can actually see changes
  const sky = board?.sky;
  const rows = (board?.departures ?? [])
    .filter((d) => d.est >= now - 20)
    .slice(0, 14)
    .map((d) => {
      const m = minutesTo(d, now);
      return {
        route: d.route,
        to: d.to,
        via: d.via,
        mins: m < 100 ? Math.max(0, m) : null,
        clock: clockOf(d.est),
        cancelled: d.status === "cancelled",
      };
    });
  const picture = JSON.stringify({
    name: CAMPUSES[campus].plate === "TRAF" ? "Trafalgar" : CAMPUSES[campus].plate,
    clock: clockOf(now),
    weather: sky ? `${sky.temp}° ${WEATHER[sky.kind]}` : "",
    rows,
  });
  useEffect(() => {
    if (grid) sign.current?.show(wallPage(JSON.parse(picture), grid.cols, grid.rows, page));
  }, [picture, grid, page]);

  useEffect(() => {
    const t = setInterval(() => setPage((p) => p + 1), 7000);
    return () => clearInterval(t);
  }, []);

  // hide the controls when nobody is touching anything
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const poke = () => {
      setAwake(true);
      clearTimeout(t);
      t = setTimeout(() => setAwake(false), 3500);
    };
    poke();
    const on = ["pointermove", "pointerdown", "keydown", "focusin"] as const;
    for (const e of on) window.addEventListener(e, poke);
    return () => {
      clearTimeout(t);
      for (const e of on) window.removeEventListener(e, poke);
    };
  }, []);

  // keep the screen on, thats kinda the point of a wall sign
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const grab = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock?.request("screen");
      } catch {} // low battery mode says no sometimes
    };
    grab();
    document.addEventListener("visibilitychange", grab);
    return () => {
      document.removeEventListener("visibilitychange", grab);
      lock?.release().catch(() => {});
    };
  }, []);

  const full = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const sound = () => {
    setSound(!loud);
    setLoud(!loud);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: handlers only close over loud
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "f") full();
      if (e.key === "s") sound();
      if (e.key === "Escape" && !document.fullscreenElement) router.push(`/${campus}`);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [loud, campus]);

  const next = rows[0];
  return (
    <main className={css.wall} data-awake={awake || undefined}>
      <h1 className={css.say} aria-live="polite">
        {next ? `${next.route} to ${next.to}, ${next.mins === null ? next.clock : `${next.mins} minutes`}` : "No buses"}
      </h1>
      <canvas ref={canvas} />
      <nav className={css.bar} aria-label="Sign controls">
        <a href={`/${campus}`} aria-label="Back to the bus">
          <Close />
        </a>
        {CAMPUS_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === campus}
            onClick={() => {
              setCampus(id);
              window.history.replaceState(null, "", `/sign/${id}`);
            }}
          >
            {id === "hmc" ? "HMC" : CAMPUSES[id].name}
          </button>
        ))}
        <button type="button" onClick={sound} aria-pressed={loud} title="Sound (s)">
          {loud ? <SoundOn /> : <SoundOff />}
          <span>clack</span>
        </button>
        <button type="button" onClick={full} title="Fullscreen (f)">
          <WallIcon />
          <span>fullscreen</span>
        </button>
      </nav>
    </main>
  );
}
