"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CampusId } from "./campuses";
import type { Sky } from "./sky";
import type { Board } from "./types";

export type LiveBoard = Board & { sky: Sky | null };

const EVERY = 15_000;

/** keeps a board fresh. stops asking when the tab is hidden, asks right away when you come back */
export function useBoard(campus: CampusId, initial: LiveBoard) {
  const [boards, setBoards] = useState<Partial<Record<CampusId, LiveBoard>>>({ [initial.campus]: initial });
  const [offline, setOffline] = useState(false);
  // your laptop clock is probably wrong by a few seconds, trust the server
  const skew = useRef(0);
  const got = useRef(0);

  const load = useCallback(async (id: CampusId, signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/board/${id}`, { signal });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as LiveBoard;
      const age = Number(res.headers.get("age") ?? 0);
      skew.current = next.now + age - Date.now() / 1000;
      got.current = Date.now();
      setBoards((b) => ({ ...b, [id]: next }));
      setOffline(false);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setOffline(true);
    }
  }, []);

  useEffect(() => {
    const stop = new AbortController();
    load(campus, stop.signal);
    const timer = setInterval(() => {
      if (!document.hidden) load(campus, stop.signal);
    }, EVERY);
    const back = () => {
      if (!document.hidden && Date.now() - got.current > 5000) load(campus, stop.signal);
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => {
      stop.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
    };
  }, [campus, load]);

  return { board: boards[campus] ?? null, offline, skew };
}

/** current time in unix seconds, ticking. starts from the server time so hydration doesnt complain */
export function useNow(start: number, skew: { current: number }) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000 + skew.current));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [skew]);
  return now;
}

export function useSaved<T>(key: string, fallback: T): [T, (v: T) => void] {
  const [value, set] = useState(fallback);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) set(JSON.parse(raw));
    } catch {}
  }, [key]);
  const save = (v: T) => {
    set(v);
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {} // private mode, whatever
  };
  return [value, save];
}
