"use client";

import { useEffect, useState } from "react";
import { CAMPUSES, type CampusId } from "@/lib/campuses";
import { FIRST_BIN, LAST_BIN, type Late as LateData, type LateRoute, usually } from "@/lib/late";
import css from "./Late.module.css";

const TALL = 7; // dots in the tallest pile
const minuteName = (m: number) =>
  m === LAST_BIN
    ? `${m} min late or worse`
    : m < 0
      ? `${-m} min early${m === FIRST_BIN ? " or more" : ""}`
      : m === 0
        ? "on time"
        : `${m} min late`;

export function Late({ campus }: { campus: CampusId }) {
  const [data, setData] = useState<LateData | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    setData(null);
    fetch(`/api/late/${campus}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {});
    return () => stop.abort();
  }, [campus]);

  // nothing collected yet, or the database is asleep. no sad empty box, just skip it
  if (!data?.routes.length) return null;

  const routes = data.routes.slice(0, 8);
  const per = Math.max(1, Math.ceil(Math.max(...routes.flatMap((r) => r.bins)) / TALL));
  const since = new Date(data.since).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    timeZone: "America/Toronto",
  });

  return (
    <section className={css.late} id="late">
      <div className={css.sign}>
        <header>
          <h2>How late is it, usually?</h2>
          <p>
            A little database job has been writing down when buses really leave {CAMPUSES[campus].name}.{" "}
            {data.seen.toLocaleString("en-CA")} departures since {since}.
          </p>
        </header>
        <ol>
          {routes.map((r) => (
            <li key={`${r.agency}${r.route}`}>
              <b style={{ background: r.color, color: r.ink }}>{r.route}</b>
              <Pile r={r} per={per} />
              <p>
                <strong>{usually(r.median)}</strong>
                <span>{Math.round(r.fine * 100)}% close enough</span>
              </p>
            </li>
          ))}
        </ol>
        <p className={css.key}>
          {per === 1 ? "One dot is one bus." : `One dot is about ${per} buses.`} The box is "close enough", so 1 min
          early to 3 min late.
        </p>
      </div>
      <i className={css.post} aria-hidden="true" />
    </section>
  );
}

const W = 20; // one minute
const D = 13; // one dot

function Pile({ r, per }: { r: LateRoute; per: number }) {
  const x = (m: number) => (m - FIRST_BIN) * W;
  const base = TALL * D + 4;
  return (
    <svg
      viewBox={`0 0 ${r.bins.length * W} ${base + 20}`}
      role="img"
      aria-label={`Route ${r.route}, ${r.n} departures: ${usually(r.median)}, ${Math.round(r.fine * 100)} percent between 1 early and 3 late`}
    >
      <rect x={x(-1)} y="0" width={W * 4} height={base} rx="5" className={css.fine} />
      {r.bins.map((n, i) => {
        const m = i + FIRST_BIN;
        const dots = n ? Math.max(1, Math.round(n / per)) : 0;
        return (
          <g key={m}>
            <title>{`${minuteName(m)}: ${n} ${n === 1 ? "bus" : "buses"}`}</title>
            <rect x={x(m)} y="0" width={W} height={base} fill="transparent" />
            {Array.from({ length: dots }, (_, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a pile of identical dots
              <circle key={k} cx={x(m) + W / 2} cy={base - D / 2 - 2 - k * D} r={D / 2 - 1} />
            ))}
          </g>
        );
      })}
      <line x1="0" x2={r.bins.length * W} y1={base} y2={base} />
      {[0, 5, 10].map((m) => (
        <text key={m} x={x(m) + W / 2} y={base + 16}>
          {m === 0 ? "on time" : `+${m}`}
        </text>
      ))}
    </svg>
  );
}
