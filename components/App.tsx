"use client";

import dynamic from "next/dynamic";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { CAMPUS_IDS, CAMPUSES, type CampusId } from "@/lib/campuses";
import { setSound } from "@/lib/flipdot/sound";
import type { Trip } from "@/lib/hops";
import type { Sky as SkyData } from "@/lib/sky";
import { lightFor, paintSky, sunHeight } from "@/lib/sun";
import { type LiveBoard, useBoard, useNow, useSaved } from "@/lib/useBoard";
import { catchable, nudge } from "@/lib/words";
import css from "./App.module.css";
import { Foot } from "./Foot";
import { Hops } from "./Hops";
import { GitHub, Shoe, SoundOff, SoundOn, Wall } from "./icons";
import { Late } from "./Late";
import { type Filter, List, starKey } from "./List";
import { Sign } from "./Sign";
import { Sky } from "./Sky";

const LiveMap = dynamic(() => import("./LiveMap"), { ssr: false });

const WEATHER: Record<SkyData["kind"], string> = {
  clear: "clear",
  cloudy: "cloudy",
  fog: "foggy",
  rain: "raining",
  snow: "snowing",
  storm: "stormy",
};

export function App({ initial, trips }: { initial: LiveBoard; trips: { now: number; trips: Trip[] } }) {
  const [campus, setCampus] = useState<CampusId>(initial.campus);
  const { board, offline, skew } = useBoard(campus, initial);
  const now = useNow(initial.now, skew);
  const [pickedId, setPicked] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [mine, setMine] = useSaved<string[]>("mine", []);
  const [walks, setWalks] = useSaved<Partial<Record<CampusId, number>>>("walk", {});
  const [loud, setLoud] = useState(false);
  const bus = useRef<HTMLDivElement>(null);

  const c = CAMPUSES[campus];
  const sky = board?.sky ?? initial.sky;
  const light = lightFor(sunHeight(now, c.lat, c.lon));
  const paint = paintSky(light, sky);

  const shown = useMemo(() => {
    const list = board?.departures ?? [];
    if (filter === "all") return list;
    if (filter === "mine") return list.filter((d) => mine.includes(starKey(d)));
    return list.filter((d) => d.agency === filter);
  }, [board, filter, mine]);

  const walk = walks[campus] ?? null;
  const picked = shown.find((d) => d.id === pickedId) ?? catchable(shown, walk, now);
  const feet = walk ?? picked?.walk ?? 4;

  const go = (id: CampusId) => {
    if (id === campus) return;
    setCampus(id);
    setPicked(null);
    setFilter("all");
    window.history.replaceState(null, "", `/${id}`);
    try {
      localStorage.setItem("campus", id);
    } catch {}
    // little suspension bounce, its cheap and it feels right
    bus.current?.animate?.(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(5px) rotate(-.15deg)" },
        { transform: "translateY(-3px)" },
        { transform: "translateY(0)" },
      ],
      { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480, easing: "ease-out" },
    );
  };

  useEffect(() => {
    document.title = picked
      ? `${picked.route} in ${Math.max(0, Math.floor((picked.est - now) / 60))} min · ${c.name}`
      : `Headsign · ${c.name}`;
  }, [picked, now, c.name]);

  const toggleSound = () => {
    setSound(!loud);
    setLoud(!loud);
  };

  const wet = sky?.kind === "rain" || sky?.kind === "storm";
  const lamps = light === "night" || light === "dusk" || wet || sky?.kind === "snow" || sky?.kind === "fog";
  const snowy = sky?.kind === "snow" || (sky?.ground ?? 0) > 0.02;

  return (
    <main
      style={
        {
          "--sky-top": paint.top,
          "--sky-low": paint.low,
          "--sky-far": paint.far,
          "--sky-ink": paint.ink,
          "--paint": c.body,
          "--stripe": c.stripe,
          "--paint-ink": c.ink,
        } as CSSProperties
      }
    >
      <section className={css.scene}>
        <Sky campus={campus} sky={sky} light={light} />

        <header className={css.top}>
          <a href="/" className={css.logo} aria-label="Headsign">
            headsign
          </a>
          {sky && (
            <p className={css.weather}>
              {sky.temp}°, {WEATHER[sky.kind]}
              <span> in {c.city}</span>
            </p>
          )}
          <nav>
            <a href="#hop">campus to campus</a>
            <a href="/say">your own sign</a>
            <a href={`/sign/${campus}`} title="Fullscreen sign">
              <Wall />
              <span>wall mode</span>
            </a>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={loud}
              title={loud ? "Mute the sign" : "Turn the sign's sound on"}
            >
              {loud ? <SoundOn /> : <SoundOff />}
              <span>{loud ? "clack on" : "clack off"}</span>
            </button>
            <a href="https://github.com/hicretsefa/headsign" aria-label="Code on GitHub">
              <GitHub />
            </a>
          </nav>
        </header>

        <div ref={bus} className={css.bus} data-lamps={lamps || undefined}>
          {snowy && <SnowCap />}
          <div className={css.markers} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <i className={css.mirror} data-side="left" aria-hidden="true" />
          <i className={css.mirror} data-side="right" aria-hidden="true" />

          <div className={css.mask}>
            <div className={css.sign}>
              <Sign dep={picked} now={now} loading={!board} />
            </div>
            <div className={css.glass}>
              <div className={css.pane}>
                <List
                  campus={campus}
                  board={board}
                  shown={shown}
                  now={now}
                  walk={walk}
                  picked={picked}
                  onPick={setPicked}
                  filter={filter}
                  onFilter={(f) => {
                    setFilter(f);
                    setPicked(null);
                  }}
                  mine={mine}
                  onStar={(k) => {
                    const next = mine.includes(k) ? mine.filter((x) => x !== k) : [...mine, k];
                    setMine(next);
                    if (!next.length && filter === "mine") setFilter("all");
                  }}
                  offline={offline}
                />
              </div>
              <div className={css.pane}>
                <LiveMap campus={campus} departures={shown} picked={picked} onPick={setPicked} />
                <Caption d={picked} />
              </div>
              <div
                className={css.wipers}
                data-on={wet || undefined}
                data-fast={sky?.heavy || undefined}
                aria-hidden="true"
              >
                <i />
                <i />
              </div>
            </div>
          </div>

          <div className={css.front}>
            <div className={css.nose}>
              <Lamp />
              <div className={css.talk}>
                <p>{nudge(picked, feet, now)}</p>
                <div className={css.walk}>
                  <Shoe />
                  <button
                    type="button"
                    aria-label="Walk one minute less"
                    disabled={feet <= 1}
                    onClick={() => setWalks({ ...walks, [campus]: feet - 1 })}
                  >
                    −
                  </button>
                  <output aria-live="polite">
                    {feet} min walk<span> to the stop</span>
                  </output>
                  <button
                    type="button"
                    aria-label="Walk one minute more"
                    disabled={feet >= 30}
                    onClick={() => setWalks({ ...walks, [campus]: feet + 1 })}
                  >
                    +
                  </button>
                </div>
              </div>
              <Lamp />
            </div>

            <div className={css.bumper}>
              {CAMPUS_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={css.plate}
                  aria-pressed={id === campus}
                  title={`${CAMPUSES[id].name} campus`}
                  onClick={() => go(id)}
                >
                  <small>{CAMPUSES[id].city}</small>
                  <b>{CAMPUSES[id].plate}</b>
                  <small aria-hidden="true">yours to wait for</small>
                </button>
              ))}
            </div>
          </div>
          <i className={css.wheel} data-side="left" aria-hidden="true" />
          <i className={css.wheel} data-side="right" aria-hidden="true" />
        </div>
        <div className={css.curb} aria-hidden="true" />
      </section>

      <Hops campus={campus} initial={trips} now={now} />
      <Late campus={campus} />
      <Foot />
    </main>
  );
}

function Caption({ d }: { d: ReturnType<typeof catchable> }) {
  if (!d) return null;
  let text = "";
  if (d.bus?.away === 0) text = d.status === "inbound" ? "waiting at the terminal" : "pulling in";
  else if (d.bus?.away) text = `${d.bus.away} stop${d.bus.away === 1 ? "" : "s"} away`;
  else if (d.bus) text = "on the road";
  else if (d.agency === "go") text = "GO doesn't share where its buses are";
  else text = "no gps for this one yet";
  const full = d.bus?.full;
  if (full && d.status === "live") {
    text += full >= 80 ? ", packed" : full >= 45 ? ", filling up" : ", lots of seats";
  }
  return (
    <p className={css.caption}>
      <b>{d.route}</b> {text}
    </p>
  );
}

const Lamp = () => (
  <span className={css.lamp} aria-hidden="true">
    <i />
    <i />
  </span>
);

const SnowCap = () => (
  <svg className={css.snowcap} viewBox="0 0 1160 34" preserveAspectRatio="none" aria-hidden="true">
    <path d="M14 34C6 18 26 9 60 10c40-9 92-5 150-2 70-9 150-6 214-1 80-9 170-8 236 0 70-8 160-7 220 1 66-7 130-6 186 1 48-4 90 4 78 25-30 2-44-6-60-5-18 1-20 8-44 6-20-2-24-8-46-7-30 1-34 7-60 6-30-1-40-9-70-8-40 1-52 9-90 8-36-1-44-8-80-8-44 0-56 9-96 8-34-1-46-8-84-8-40 0-50 8-86 8-30 0-40-7-74-7-40 0-52 8-86 7-26-1-34-8-60-7-24 1-30 7-52 6-20-1-24-6-42-3Z" />
  </svg>
);
