"use client";

import { Fragment, useEffect, useState } from "react";
import { CAMPUS_IDS, CAMPUSES, type CampusId } from "@/lib/campuses";
import type { Leg, Trip } from "@/lib/hops";
import css from "./Hops.module.css";
import { Swap } from "./icons";
import { clockOf } from "./Sign";

type Data = { now: number; trips: Trip[] };

const other = (c: CampusId): CampusId => (c === "trafalgar" ? "davis" : "trafalgar");
const len = (sec: number) => {
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
};

export function Hops({ campus, initial, now }: { campus: CampusId; initial: Data; now: number }) {
  const [pair, setPair] = useState<[CampusId, CampusId]>([campus, other(campus)]);
  const [data, setData] = useState<Data | null>(initial);
  const [failed, setFailed] = useState(false);
  const [from, to] = pair;

  // follow the bus up top
  useEffect(() => setPair(([, t]) => [campus, t === campus ? other(campus) : t]), [campus]);

  useEffect(() => {
    const stop = new AbortController();
    const load = () =>
      fetch(`/api/hops?from=${from}&to=${to}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d: Data) => {
          setData(d);
          setFailed(false);
        })
        .catch((e) => {
          if (e?.name !== "AbortError") setFailed(true);
        });
    load();
    const t = setInterval(() => !document.hidden && load(), 45_000);
    return () => {
      stop.abort();
      clearInterval(t);
    };
  }, [from, to]);

  const pick = (side: 0 | 1, id: CampusId) => {
    setData(null);
    setPair(([a, b]) => {
      if (side === 0) return id === b ? [b, a] : [id, b];
      return id === a ? [b, a] : [a, id];
    });
  };

  const trips = data?.trips.filter((t) => t.leave > now - 60) ?? [];

  return (
    <section className={css.hops} id="hop">
      <div className={css.sign}>
        <header>
          <h2>Class on another campus?</h2>
          <p>
            Three campuses, three cities, four bus companies that don't really talk to each other. This checks all of
            them at once.
          </p>
        </header>

        <div className={css.pick}>
          <Select label="From" value={from} onChange={(id) => pick(0, id)} />
          <button
            type="button"
            className={css.swap}
            aria-label="Swap directions"
            onClick={() => {
              setData(null);
              setPair([to, from]);
            }}
          >
            <Swap />
          </button>
          <Select label="To" value={to} onChange={(id) => pick(1, id)} />
        </div>

        {!data && !failed && <p className={css.wait}>Checking timetables...</p>}
        {failed && !trips.length && <p className={css.wait}>Couldn't load this one. Give it a sec and try again.</p>}
        {data && !trips.length && !failed && (
          <p className={css.wait}>No way to get there for the next few hours. Taxi or sleepover.</p>
        )}

        <ol className={css.trips}>
          {trips.map((t, i) => (
            <li key={t.id}>
              <details open={i === 0} name="hop">
                <summary>
                  <span className={css.times}>
                    <b>{clockOf(t.leave)}</b>
                    <i aria-hidden="true">→</i>
                    <span className={css.sr}>to</span>
                    <b>{clockOf(t.arrive)}</b>
                  </span>
                  <Strip t={t} />
                  <span className={css.total}>{len(t.arrive - t.leave)}</span>
                </summary>
                <Steps t={t} to={CAMPUSES[to].name} />
              </details>
            </li>
          ))}
        </ol>
      </div>
      <i className={css.post} aria-hidden="true" />
      <i className={css.post} aria-hidden="true" />
    </section>
  );
}

function Select({ label, value, onChange }: { label: string; value: CampusId; onChange: (id: CampusId) => void }) {
  return (
    <label className={css.select}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as CampusId)}>
        {CAMPUS_IDS.map((id) => (
          <option key={id} value={id}>
            {id === "hmc" ? "HMC" : CAMPUSES[id].name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** the trip drawn to scale, so you can see how much of it is just standing around */
function Strip({ t }: { t: Trip }) {
  return (
    <span className={css.strip} aria-hidden="true">
      {t.legs.map((l, i) => (
        <Fragment key={l.dep}>
          {i > 0 && (
            <i style={{ flexGrow: Math.max(1, t.gaps[i - 1] / 60) }} data-bad={t.gaps[i - 1] < 45 || undefined} />
          )}
          <b style={{ flexGrow: Math.max(1, (l.arr - l.dep) / 60), background: l.color, color: l.ink }}>{l.route}</b>
        </Fragment>
      ))}
    </span>
  );
}

const lateness = (l: Leg) => {
  if (l.status === "cancelled") return "cancelled";
  if (l.status !== "live") return "";
  const m = Math.round(l.late / 60);
  return m >= 2 ? `${m} min late rn` : "on time rn";
};

function Steps({ t, to }: { t: Trip; to: string }) {
  return (
    <ol className={css.steps}>
      {t.legs.map((l, i) => {
        const gap = Math.round((t.gaps[i] ?? 0) / 60);
        return (
          <Fragment key={l.dep}>
            <li>
              <time>{clockOf(l.dep)}</time>
              <div>
                <p>
                  <b style={{ background: l.color, color: l.ink }}>{l.route}</b> {l.agency} toward {l.to}
                  {lateness(l) && <em data-live>{lateness(l)}</em>}
                </p>
                <small>
                  Get on at {l.from}. {l.stops} {l.stops === 1 ? "stop" : "stops"}, off at {l.off} at {clockOf(l.arr)}.
                </small>
              </div>
            </li>
            {i < t.legs.length - 1 && (
              <li className={css.change} data-bad={t.gaps[i] < 45 || undefined}>
                <span />
                <p>
                  {t.gaps[i] < 45
                    ? "Yeah you're probably missing this one."
                    : gap < 5
                      ? `${gap} min to change. Move fast.`
                      : `${gap} min to change${gap > 14 ? ", enough for a coffee" : ""}.`}
                </p>
              </li>
            )}
          </Fragment>
        );
      })}
      <li>
        <time>{clockOf(t.arrive)}</time>
        <div>
          <p>You're at {to}.</p>
        </div>
      </li>
    </ol>
  );
}
