"use client";

import { useEffect, useRef } from "react";
import type { CampusId } from "@/lib/campuses";
import type { Sky as SkyData } from "@/lib/sky";
import type { Light } from "@/lib/sun";
import css from "./Sky.module.css";

export function Sky({ campus, sky, light }: { campus: CampusId; sky: SkyData | null; light: Light }) {
  const wet = sky?.kind === "rain" || sky?.kind === "storm" || sky?.kind === "snow";
  const clouds = sky && sky.kind !== "clear" ? 5 : 2;
  return (
    <div className={css.sky} aria-hidden="true">
      {light === "night" && <Stars />}
      {(!sky || sky.kind === "clear" || light === "low") && <div className={css.sun} data-light={light} />}
      {Array.from({ length: clouds }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: clouds dont move around in the list, only in the sky
        <Cloud key={i} i={i} />
      ))}
      <Skyline campus={campus} light={light} />
      {wet && sky && <Falling kind={sky.kind === "snow" ? "snow" : "rain"} heavy={sky.heavy} wind={sky.wind} />}
    </div>
  );
}

const Cloud = ({ i }: { i: number }) => (
  <svg
    aria-hidden="true"
    className={css.cloud}
    viewBox="0 0 200 60"
    style={{
      top: `${[9, 21, 5, 28, 15][i]}%`,
      width: [230, 170, 290, 150, 210][i],
      animationDuration: `${[190, 260, 230, 170, 300][i]}s`,
      animationDelay: `-${[40, 190, 120, 20, 90][i]}s`,
    }}
  >
    <path d="M20 58a18 18 0 0 1 2-36 30 30 0 0 1 56-8 24 24 0 0 1 40 6 20 20 0 0 1 30 8 15 15 0 0 1 28 12 9 9 0 0 1 4 18Z" />
  </svg>
);

const Stars = () => (
  <svg aria-hidden="true" className={css.stars} viewBox="0 0 1000 400" preserveAspectRatio="xMidYMin slice">
    {/* placed by hand-ish. random ones always end up clumped */}
    {"40,60 110,130 170,40 235,95 300,30 340,170 405,75 470,120 520,35 590,90 640,160 690,50 745,115 800,40 860,140 905,75 960,30 80,210 270,220 560,215 780,230 930,205"
      .split(" ")
      .map((p, i) => {
        const [x, y] = p.split(",");
        return <circle key={p} cx={x} cy={y} r={i % 4 === 0 ? 1.7 : 1} />;
      })}
  </svg>
);

/** flat silhouettes of what you'd actually see around each campus */
function Skyline({ campus, light }: { campus: CampusId; light: Light }) {
  const lit = light === "night" || light === "dusk";
  return (
    <svg aria-hidden="true" className={css.skyline} viewBox="0 0 1600 260" preserveAspectRatio="xMidYMax slice">
      {campus === "hmc" && (
        <g>
          <path d="M0 260v-70h70v-30h60v45h50v-95h64v70h40v-50h56v130Z" />
          <path d="M360 260v-120h58v-34h10v34h34v120Zm130 0v-88h70v88Z" />
          {/* the marilyn towers. had to */}
          <path d="M1090 260c-16-30 12-52 2-84s-14-52 4-84c12-22 6-44 4-62h52c10 24 2 44-6 66-12 32-2 52 4 84s-14 50-4 80Z" />
          <path d="M1190 260c10-24-8-46 0-72s16-44 4-72 0-34 4-48h48c8 20 2 34-4 50-8 26 6 44 8 72s-14 44-6 70Z" />
          <path d="M1290 260v-108h54v-22h50v130Zm120 0v-70h66v-46h62v46h62v70Z" />
          <path d="M600 260v-52h120v-26h90v26h150v52Z" opacity=".7" />
        </g>
      )}
      {campus === "davis" && (
        <g>
          <path d="M0 260v-40l36-24 36 24v-10l38-26 38 26v8l32-22 32 22v42Zm250 0v-62h210v-24h120v24h60v62Z" />
          {/* water tower */}
          <path d="M1180 260l12-92h-8c-26-6-40-20-40-38 0-24 32-40 72-40s72 16 72 40c0 18-14 32-40 38h-8l12 92h-12l-10-92h-28l-10 92Z" />
          <path d="M1330 260v-36l34-24 34 24v-8l38-26 38 26v6l36-24 36 24 54-20v58Z" />
          <path
            d="M680 260c0-26 16-44 34-44s30 16 32 32c6-22 20-36 36-36s34 22 34 48Zm240 0c0-24 14-40 30-40s30 18 30 40Z"
            opacity=".7"
          />
        </g>
      )}
      {campus === "trafalgar" && (
        <g>
          <path d="M0 260c0-50 20-86 44-86s36 26 40 54c10-40 26-64 48-64s42 40 42 96Zm190 0c0-60 22-104 50-104s50 44 50 104Z" />
          <path d="M320 260v-56h150v-22h70v22h90v56Z" />
          <path d="M1060 260v-62l24-20v-40l10-46 10 46v40l24 20v62Zm70 0c4-54 24-92 48-92s38 28 42 56c8-46 28-76 52-76s50 48 52 112Z" />
          <path d="M1340 260c0-44 18-74 38-74s34 22 38 46c8-32 26-52 46-52s34 20 38 44c10-26 26-42 46-42s54 34 54 78Z" />
          <path d="M700 260c0-30 16-52 36-52s36 22 36 52Zm120 0c0-24 14-42 30-42s30 18 30 42Z" opacity=".7" />
        </g>
      )}
      {lit && <Windows campus={campus} />}
    </svg>
  );
}

const WINDOWS: Record<CampusId, string> = {
  hmc: "88,178 108,178 196,132 212,150 228,132 196,170 300,156 316,176 376,160 392,184 440,160 440,200 1110,60 1122,96 1112,140 1116,190 1210,96 1222,140 1214,200 1304,170 1320,196 1360,150 1376,170 1492,164 1510,184 640,226 760,200 850,226",
  davis: "26,226 110,212 180,216 280,214 310,214 340,214 400,214 500,196 540,196 600,214 1364,226 1436,212 1510,212",
  trafalgar: "350,220 380,220 410,220 490,200 560,220 590,220 1094,190",
};
const Windows = ({ campus }: { campus: CampusId }) => (
  <g className={css.windows}>
    {WINDOWS[campus].split(" ").map((p) => {
      const [x, y] = p.split(",");
      return <rect key={p} x={x} y={y} width="7" height="9" />;
    })}
  </g>
);

function Falling({ kind, heavy, wind }: { kind: "rain" | "snow"; heavy: boolean; wind: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    const size = () => {
      w = c.width = c.clientWidth;
      h = c.height = c.clientHeight;
    };
    size();
    window.addEventListener("resize", size);
    const n = Math.round((w / 1400) * (kind === "snow" ? 150 : 190) * (heavy ? 1.8 : 1));
    const drops = Array.from({ length: n }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.4 + Math.random() * 0.6,
      s: Math.random() * 6.3,
    }));
    const lean = Math.min(0.35, wind / 90);
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      g.clearRect(0, 0, w, h);
      g.fillStyle = "#fff";
      g.strokeStyle = "rgba(255,255,255,.42)";
      g.lineWidth = 1.2;
      g.beginPath();
      for (const d of drops) {
        const speed = kind === "snow" ? 60 * d.z : 950 * d.z;
        d.y += (speed * dt) / h;
        d.x += (lean * speed * dt + (kind === "snow" ? Math.sin(now / 900 + d.s) * 14 * dt : 0)) / w;
        if (d.y > 1) {
          d.y = -0.03;
          d.x = Math.random() * 1.2 - 0.2;
        }
        if (d.x > 1) d.x -= 1;
        const x = d.x * w;
        const y = d.y * h;
        if (kind === "snow") {
          g.moveTo(x, y);
          g.arc(x, y, 1 + d.z * 2, 0, 7);
        } else {
          g.moveTo(x, y);
          g.lineTo(x - lean * 16 * d.z, y - 16 * d.z);
        }
      }
      if (kind === "snow") {
        g.globalAlpha = 0.85;
        g.fill();
      } else g.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, [kind, heavy, wind]);
  return <canvas ref={ref} className={css.falling} />;
}
