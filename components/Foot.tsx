import meta from "@/data/meta.json";
import css from "./Foot.module.css";

const rows = meta.feeds.reduce((n, f) => n + f.rows, 0);

export function Foot() {
  return (
    <footer className={css.foot}>
      <div className={css.about}>
        <div>
          <h2>What even is this</h2>
          <p>
            A bus sign for Sheridan students. It reads the live GPS feeds from Brampton Transit, MiWay and Oakville
            Transit every few seconds, matches them with {(rows / 1e6).toFixed(1)} million rows of timetable, and flips
            some dots.
          </p>
        </div>
        <div>
          <h2>"Bus on its way"?</h2>
          <p>
            Most apps go blind until a trip actually starts. Here, if the bus is still finishing its previous run, you
            see that bus, and the time moves if it's running late.
          </p>
        </div>
        <div>
          <h2>Why is GO always "timetable"</h2>
          <p>
            Their live feed needs a private key. So 19s, 56s and friends show what the schedule says and nothing more.
            Leave a bit of extra time.
          </p>
        </div>
      </div>

      <p className={css.say}>
        Also, you can <a href="/say">make the bus say whatever you want</a>.
      </p>

      <div className={css.paint} aria-hidden="true">
        <span>HEADSIGN</span>
      </div>

      <div className={css.small}>
        <p>
          Made by <a href="https://hicret.vercel.app">Hicret Sefa</a>.{" "}
          <a href="https://github.com/hicretsefa/headsign">Code is on GitHub</a>. Student project, not run by or
          connected to Sheridan College or any of the transit agencies.
        </p>
        <p>
          Timetable and live data: Brampton Transit (CC BY 4.0), City of Mississauga, Oakville Transit. GO data used
          with the permission of Metrolinx, who make no promises about its accuracy. Map tiles by{" "}
          <a href="https://openfreemap.org">OpenFreeMap</a>, © OpenMapTiles, data from{" "}
          <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>. Weather by{" "}
          <a href="https://open-meteo.com">Open-Meteo</a>. Timetables last updated{" "}
          {new Date(meta.built).toLocaleDateString("en-CA", {
            month: "short",
            day: "numeric",
            timeZone: "America/Toronto",
          })}
          .
        </p>
      </div>
    </footer>
  );
}
