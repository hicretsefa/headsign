"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { CAMPUS_IDS, CAMPUSES } from "@/lib/campuses";
import { SAY, type Saying, sayingPages, sayingQuery } from "@/lib/flipdot/custom";
import { FlipSign } from "@/lib/flipdot/sign";
import { clatter, setSound } from "@/lib/flipdot/sound";
import bus from "./App.module.css";
import { SoundOff, SoundOn } from "./icons";
import css from "./Say.module.css";
import { Sky } from "./Sky";

const IDEAS: [route: string, words: string][] = [
  ["", "sorry not in service"],
  ["66", "tim hortons"],
  ["404", "sleep not found"],
  ["8AM", "why did i pick this class"],
  ["", "hi mom"],
];

/** lost = the 404 page. its the same bus with nothing to type into */
export function Say({ initial, lost }: { initial: Saying; lost?: boolean }) {
  const empty = !initial.route && !initial.words;
  const [s, setS] = useState<Saying>(empty ? { ...initial, route: "66", words: "your text here" } : initial);
  const [page, setPage] = useState(0);
  const [copied, setCopied] = useState(false);
  const [loud, setLoud] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sign = useRef<FlipSign | null>(null);
  const paint = CAMPUSES[s.bus];
  const pages = useMemo(() => sayingPages({ route: s.route, words: s.words }), [s.route, s.words]);

  useEffect(() => {
    if (!canvas.current || !box.current) return;
    const f = new FlipSign(canvas.current, { cols: SAY.cols, rows: SAY.rows, onFlip: clatter });
    f.instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    sign.current = f;
    const see = new ResizeObserver(() => box.current && f.resize(box.current.clientWidth));
    see.observe(box.current);
    return () => {
      see.disconnect();
      f.destroy();
    };
  }, []);

  useEffect(() => {
    sign.current?.show(pages[page % pages.length]);
  }, [pages, page]);

  useEffect(() => {
    if (pages.length < 2) return;
    const t = setInterval(() => setPage((p) => p + 1), 2600);
    return () => clearInterval(t);
  }, [pages.length]);

  // keep the address bar in sync, but not on every key press (safari gets mad after 100)
  useEffect(() => {
    if (lost) return;
    const t = setTimeout(() => {
      const q = sayingQuery(s);
      window.history.replaceState(null, "", q ? `/say?${q}` : "/say");
    }, 400);
    return () => clearTimeout(t);
  }, [s, lost]);

  const change = (next: Partial<Saying>) => {
    setPage(0);
    setS({ ...s, ...next });
  };

  const share = async () => {
    const url = `${window.location.origin}/say?${sayingQuery(s)}`;
    // phones get the native share sheet, everyone else gets the clipboard
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const nothing = !s.route.trim() && !s.words.trim();

  return (
    <main
      style={
        {
          "--sky-top": "#7fb0d6",
          "--sky-low": "#d8e6ea",
          "--sky-far": "#a9bcc6",
          "--sky-ink": "#12262f",
          "--paint": paint.body,
          "--paint-ink": paint.ink,
        } as CSSProperties
      }
    >
      <section className={bus.scene}>
        <Sky campus={s.bus} sky={null} light="day" />
        <header className={bus.top}>
          <a href="/" className={bus.logo}>
            headsign
          </a>
          <nav className={css.nav}>
            <a href={`/${s.bus}`}>back to the real buses</a>
          </nav>
        </header>

        <div className={bus.bus}>
          <i className={bus.mirror} data-side="left" aria-hidden="true" />
          <i className={bus.mirror} data-side="right" aria-hidden="true" />
          <div className={bus.mask}>
            <div className={bus.sign}>
              <div ref={box} style={{ lineHeight: 0, aspectRatio: `${SAY.cols} / ${SAY.rows}` }}>
                <canvas
                  ref={canvas}
                  role="img"
                  aria-label={`Bus sign saying ${s.route} ${s.words}`}
                  style={{ width: "100%", height: "100%" }}
                />
              </div>
            </div>
            {lost ? (
              <p className={css.lost}>
                Either the link is broken or I am. <a href="/">Take me to the real buses</a>
              </p>
            ) : (
              <form className={css.form} onSubmit={(e) => e.preventDefault()}>
                <label>
                  <span>Route</span>
                  <input
                    value={s.route}
                    maxLength={SAY.maxRoute}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => change({ route: e.target.value })}
                  />
                </label>
                <label>
                  <span>Going to</span>
                  <input
                    value={s.words}
                    maxLength={SAY.maxWords}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => change({ words: e.target.value })}
                  />
                </label>
                <div className={css.act}>
                  <button type="button" onClick={share} disabled={nothing} className={css.main}>
                    {copied ? "Copied!" : "Copy link"}
                  </button>
                  <a href={`/say/card?${sayingQuery(s)}`} download="bus-sign.png" data-off={nothing || undefined}>
                    Save picture
                  </a>
                  <button
                    type="button"
                    title={loud ? "Mute the sign" : "Turn the sound on"}
                    aria-pressed={loud}
                    onClick={() => {
                      setSound(!loud);
                      setLoud(!loud);
                    }}
                  >
                    {loud ? <SoundOn /> : <SoundOff />}
                    <span>{loud ? "clack on" : "clack off"}</span>
                  </button>
                </div>
                <p>
                  No ideas? Try{" "}
                  {IDEAS.map(([route, words], i) => (
                    <span key={words}>
                      {i > 0 && (i === IDEAS.length - 1 ? " or " : ", ")}
                      <button type="button" onClick={() => change({ route, words })}>
                        {[route, words].filter(Boolean).join(" ")}
                      </button>
                    </span>
                  ))}
                  .
                </p>
              </form>
            )}
          </div>

          <div className={bus.front}>
            <div className={bus.nose}>
              <Lamp />
              <div className={bus.talk}>
                <h1 className={css.title}>{lost ? "This page isn't on any route" : "Make the bus say something"}</h1>
              </div>
              <Lamp />
            </div>
            <div className={bus.bumper}>
              {CAMPUS_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={bus.plate}
                  aria-pressed={id === s.bus}
                  title={`Paint it like a ${CAMPUSES[id].city} bus`}
                  onClick={() => change({ bus: id })}
                >
                  <small>{CAMPUSES[id].city}</small>
                  <b>{CAMPUSES[id].plate}</b>
                  <small aria-hidden="true">yours to wait for</small>
                </button>
              ))}
            </div>
          </div>
          <i className={bus.wheel} data-side="left" aria-hidden="true" />
          <i className={bus.wheel} data-side="right" aria-hidden="true" />
        </div>
        <div className={bus.curb} aria-hidden="true" />
      </section>
    </main>
  );
}

const Lamp = () => (
  <span className={bus.lamp} aria-hidden="true">
    <i />
    <i />
  </span>
);
