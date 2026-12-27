"use client";

import { type CSSProperties, useState } from "react";
import type { AgencyId, CampusId } from "@/lib/campuses";
import { AGENCIES, CAMPUSES } from "@/lib/campuses";
import type { Board, Departure } from "@/lib/types";
import { minutesTo, statusText } from "@/lib/words";
import { Star } from "./icons";
import css from "./List.module.css";
import { clockOf } from "./Sign";

export type Filter = "all" | "mine" | AgencyId;

type Props = {
  campus: CampusId;
  board: Board | null;
  shown: Departure[];
  now: number;
  walk: number | null;
  picked: Departure | null;
  onPick: (id: string) => void;
  filter: Filter;
  onFilter: (f: Filter) => void;
  mine: string[];
  onStar: (key: string) => void;
  offline: boolean;
};

export const starKey = (d: Pick<Departure, "agency" | "route">) => `${d.agency}:${d.route}`;

/** "Campus terminal, west side" may only break after the comma, a lonely "side" looks silly */
function Spot({ at }: { at: string }) {
  const cut = at.lastIndexOf(", ") + 2;
  if (cut < 2) return at;
  return (
    <>
      {at.slice(0, cut)}
      <span className={css.side}>{at.slice(cut)}</span>
    </>
  );
}

export function List(p: Props) {
  const { board, now, campus } = p;
  const [open, setOpen] = useState(false); // phones only show a few until you ask
  const [early, setEarly] = useState(false);

  // buses that leave before you could even walk there. keep the last 2 around in case you feel like running
  const tooLate = (d: Departure) => d.est - (p.walk ?? d.walk) * 60 < now;
  const first = p.shown.findIndex((d) => !tooLate(d));
  const skip = first > 2 ? first - 2 : 0;
  const agencies = [...new Set(board?.departures.map((d) => d.agency) ?? [])];
  const down = Object.entries(board?.feeds ?? {})
    .filter(([, s]) => s === "down")
    .map(([a]) => AGENCIES[a as AgencyId].name);

  const chip = (id: Filter, label: string) => (
    <button key={id} type="button" aria-pressed={p.filter === id} onClick={() => p.onFilter(id)}>
      {label}
    </button>
  );

  return (
    <div className={css.list}>
      <header className={css.head}>
        <h1>
          Leaving <span>{CAMPUSES[campus].name}</span>
        </h1>
        <fieldset className={css.chips} aria-label="Filter buses">
          {chip("all", "all")}
          {p.mine.length > 0 && chip("mine", "my buses")}
          {agencies.length > 1 && agencies.map((a) => chip(a, AGENCIES[a].short))}
        </fieldset>
      </header>

      {(down.length > 0 || p.offline) && (
        <p className={css.warn} role="status">
          {p.offline
            ? "You're offline. This is the last thing I heard."
            : `${down.join(" and ")} isn't sending live data right now, so those times are from the timetable.`}
        </p>
      )}
      {board?.nextDay && <p className={css.warn}>That's it for tonight. These are the first ones in the morning.</p>}

      <ul className={css.rows} data-open={open || undefined}>
        {!board &&
          Array.from({ length: 7 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: its 7 grey boxes
            <li key={i} className={css.ghost} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        {skip > 1 && !early && (
          <li className={css.early}>
            <button type="button" onClick={() => setEarly(true)}>
              {skip} more leaving before you'd get there
            </button>
          </li>
        )}
        {p.shown.slice(early || skip < 2 ? 0 : skip).map((d, i) => {
          const mins = minutesTo(d, now);
          const st = statusText(d);
          const starred = p.mine.includes(starKey(d));
          return (
            <li
              key={d.id}
              data-on={d.id === p.picked?.id || undefined}
              data-off={d.status === "cancelled" || undefined}
              data-gone={tooLate(d) || undefined}
              data-extra={i > 6 || undefined}
            >
              <button
                type="button"
                className={css.row}
                onClick={() => p.onPick(d.id)}
                aria-pressed={d.id === p.picked?.id}
              >
                <span className={css.route} style={{ "--plate": d.color, "--on": d.ink } as CSSProperties}>
                  {d.route}
                </span>
                <span className={css.what}>
                  <span>
                    <strong>{d.to}</strong>
                    {mins < 1 && d.status !== "cancelled" ? (
                      <b>now</b>
                    ) : mins < 60 ? (
                      <b>
                        {mins}
                        <i> min</i>
                      </b>
                    ) : (
                      <b className={css.clock}>{clockOf(d.est)}</b>
                    )}
                  </span>
                  <span>
                    <small>
                      <span className={css.road}>{d.via === "GO bus" ? "From " : `${d.via} from `}</span>
                      <Spot at={d.platform ? `${d.stop}, platform ${d.platform}` : d.stop} />
                    </small>
                    <small data-tone={st.tone}>
                      {(d.status === "live" || d.status === "inbound") && <em className={css.dot} />}
                      {st.text}
                    </small>
                  </span>
                </span>
              </button>
              <button
                type="button"
                className={css.star}
                aria-pressed={starred}
                aria-label={starred ? `Remove ${d.route} from my buses` : `Save ${d.route} to my buses`}
                onClick={() => p.onStar(starKey(d))}
              >
                <Star on={starred} />
              </button>
            </li>
          );
        })}
        {board && !p.shown.length && (
          <li className={css.none}>
            {p.filter === "mine" ? "None of your buses for the next few hours." : "Nothing coming up. Suspicious."}
          </li>
        )}
      </ul>
      {!open && p.shown.length - skip > 7 && (
        <button type="button" className={css.more} onClick={() => setOpen(true)}>
          {p.shown.length - (early ? 0 : skip) - 7} more after that
        </button>
      )}
    </div>
  );
}
