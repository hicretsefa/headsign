"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as GlMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { CAMPUSES, type CampusId } from "@/lib/campuses";
import { decode } from "@/lib/gtfs/polyline";
import { mapStyle } from "@/lib/mapStyle";
import type { Departure } from "@/lib/types";
import css from "./LiveMap.module.css";

type Props = {
  campus: CampusId;
  departures: Departure[];
  picked: Departure | null;
  onPick: (id: string) => void;
};

type Pin = { marker: Marker; el: HTMLButtonElement; at: [number, number]; raf: number };

const EMPTY = { type: "FeatureCollection" as const, features: [] };
const shapeFiles = new Map<CampusId, Promise<string[]>>();
const loadShapes = (c: CampusId) => {
  let p = shapeFiles.get(c);
  if (!p) {
    p = fetch(`/data/shapes-${c}.json`).then((r) => r.json());
    shapeFiles.set(c, p);
  }
  return p;
};

export default function LiveMap({ campus, departures, picked, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<GlMap | null>(null);
  const gl = useRef<typeof import("maplibre-gl") | null>(null);
  const pins = useRef(new Map<string, Pin>());
  const campusPin = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const pick = useRef(onPick);
  pick.current = onPick;

  // biome-ignore lint/correctness/useExhaustiveDependencies: only builds the map once, campus changes are handled below
  useEffect(() => {
    let dead = false;
    // the map weighs more than everything else together. on a phone its below the list, so it
    // only gets loaded when you scroll
    const seen = new Promise<void>((go) => {
      const eyes = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          eyes.disconnect();
          go();
        },
        { rootMargin: "0px 0px -170px" },
      );
      if (box.current) eyes.observe(box.current);
      addEventListener("scroll", () => go(), { once: true, passive: true });
    });
    (async () => {
      await seen;
      const lib = await import("maplibre-gl");
      if (dead || !box.current) return;
      gl.current = lib;
      lib.setWorkerUrl("/vendor/maplibre-worker.mjs"); // copied there by scripts/copy-worker.mjs
      const c = CAMPUSES[campus];
      let m: GlMap;
      try {
        m = new lib.Map({
          container: box.current,
          style: mapStyle,
          center: [c.lon, c.lat],
          zoom: 12.6,
          minZoom: 8,
          maxZoom: 17,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          cooperativeGestures: matchMedia("(pointer: coarse)").matches,
        });
      } catch {
        setFailed(true); // no webgl
        return;
      }
      m.touchZoomRotate.disableRotation();
      map.current = m;
      m.on("load", () => {
        m.addSource("route", { type: "geojson", data: EMPTY });
        m.addSource("stop", { type: "geojson", data: EMPTY });
        const under = "road-names";
        m.addLayer(
          {
            id: "route",
            type: "line",
            source: "route",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#e6ef3a", "line-width": 3.5, "line-opacity": 0.9 },
          },
          under,
        );
        m.addLayer({
          id: "stop",
          type: "circle",
          source: "stop",
          paint: {
            "circle-radius": 6,
            "circle-color": "#14191b",
            "circle-stroke-color": "#e6ef3a",
            "circle-stroke-width": 3,
          },
        });
        setReady(true);
      });
    })();
    return () => {
      dead = true;
      for (const p of pins.current.values()) cancelAnimationFrame(p.raf);
      pins.current.clear();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // campus pin + jump there
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !gl.current) return;
    const c = CAMPUSES[campus];
    campusPin.current?.remove();
    const el = document.createElement("div");
    el.className = css.campus;
    el.textContent = c.name;
    campusPin.current = new gl.current.Marker({ element: el, anchor: "bottom" }).setLngLat([c.lon, c.lat]).addTo(m);
  }, [ready, campus]);

  // buses
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !gl.current) return;
    const seen = new Set<string>();
    for (const d of departures) {
      if (!d.bus) continue;
      // one bus can be on the board twice (this run and the next one), only draw it once
      const spot = `${d.bus.lon.toFixed(5)},${d.bus.lat.toFixed(5)}`;
      if (seen.has(spot)) continue;
      seen.add(spot);
      seen.add(d.id);
      const to: [number, number] = [d.bus.lon, d.bus.lat];
      let pin = pins.current.get(d.id);
      if (!pin) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = css.bus;
        el.innerHTML = `<i></i><b></b>`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          pick.current(d.id);
        });
        pin = { el, at: to, raf: 0, marker: new gl.current.Marker({ element: el }).setLngLat(to).addTo(m) };
        pins.current.set(d.id, pin);
      }
      const p = pin;
      p.el.style.setProperty("--c", d.color);
      p.el.style.setProperty("--i", d.ink);
      p.el.setAttribute("aria-label", `Route ${d.route} to ${d.to}`);
      (p.el.lastElementChild as HTMLElement).textContent = d.route;
      const nose = p.el.firstElementChild as HTMLElement;
      nose.hidden = d.bus.heading === null;
      nose.style.transform = `rotate(${d.bus.heading ?? 0}deg)`;
      p.el.toggleAttribute("data-on", d.id === picked?.id);
      if (p.at[0] !== to[0] || p.at[1] !== to[1]) {
        const a = p.at;
        const t0 = performance.now();
        cancelAnimationFrame(p.raf);
        const glide = (t: number) => {
          const k = Math.min(1, (t - t0) / 1800);
          const e = 1 - (1 - k) ** 3;
          p.at = [a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e];
          p.marker.setLngLat(p.at);
          if (k < 1) p.raf = requestAnimationFrame(glide);
        };
        p.raf = requestAnimationFrame(glide);
      }
    }
    for (const [id, p] of pins.current) {
      if (seen.has(id)) continue;
      cancelAnimationFrame(p.raf);
      p.marker.remove();
      pins.current.delete(id);
    }
  }, [ready, departures, picked?.id]);

  // selected route + camera
  const focus = picked ? `${campus}|${picked.id}` : campus;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only move the camera when the choice changes, not every 15s
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !gl.current) return;
    let off = false;
    const c = CAMPUSES[campus];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bounds = new gl.current.LngLatBounds([c.lon, c.lat], [c.lon, c.lat]);
    if (picked) {
      bounds.extend(picked.at);
      if (picked.bus) bounds.extend([picked.bus.lon, picked.bus.lat]);
    }
    m.fitBounds(bounds, {
      padding: { top: 60, bottom: 54, left: 44, right: 44 },
      maxZoom: 13.8,
      duration: calm ? 0 : 900,
    });
    loadShapes(campus)
      .then((all) => {
        if (off || !map.current) return;
        const line = picked ? decode(all[picked.shape] ?? "") : [];
        (m.getSource("route") as GeoJSONSource)?.setData(
          line.length
            ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line } }
            : EMPTY,
        );
        (m.getSource("stop") as GeoJSONSource)?.setData(
          picked ? { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: picked.at } } : EMPTY,
        );
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [ready, focus]);

  return (
    <div className={css.wrap}>
      <div ref={box} className={css.map} role="region" aria-label={`Live map around ${CAMPUSES[campus].name}`} />
      {failed && <p className={css.sorry}>Your browser won't do WebGL so there's no map. The list still works fine.</p>}
    </div>
  );
}
