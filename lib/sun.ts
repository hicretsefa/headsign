import type { Sky } from "./sky";

/** how high the sun is in degrees. rough formula, off by like half a degree, fine for painting a sky */
export function sunHeight(unix: number, lat: number, lon: number): number {
  const rad = Math.PI / 180;
  const d = unix / 86400 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const dec = Math.asin(Math.sin(e) * Math.sin(l));
  const sidereal = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 * rad + lon * rad;
  const h = sidereal - ra;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(h)) / rad;
}

export type Light = "day" | "low" | "dusk" | "night";

export function lightFor(height: number): Light {
  if (height > 10) return "day";
  if (height > 0.5) return "low";
  if (height > -7) return "dusk";
  return "night";
}

type Paint = { top: string; low: string; far: string; ink: string };

const CLEAR: Record<Light, Paint> = {
  day: { top: "#7fbde6", low: "#cde8f4", far: "#a3c9dc", ink: "#12222c" },
  low: { top: "#89b4d8", low: "#f8d9ad", far: "#b9b5b4", ink: "#1a2127" },
  dusk: { top: "#4a4f86", low: "#f3a27a", far: "#6a5578", ink: "#fff5ea" },
  night: { top: "#101a30", low: "#27395c", far: "#1a2744", ink: "#e8eefb" },
};
const GREY: Record<Light, Paint> = {
  day: { top: "#a7b7c0", low: "#d9e0e2", far: "#b3bfc4", ink: "#172126" },
  low: { top: "#9aa7b1", low: "#d9d2c8", far: "#a9adb0", ink: "#1a2025" },
  dusk: { top: "#4d5367", low: "#a98f92", far: "#5d5a6b", ink: "#fbf4ee" },
  night: { top: "#151b26", low: "#2f3947", far: "#212936", ink: "#e8edf3" },
};

export function paintSky(light: Light, sky: Sky | null): Paint {
  if (!sky || sky.kind === "clear") return CLEAR[light];
  const g = GREY[light];
  if (sky.kind === "rain" || sky.kind === "storm") {
    return light === "day" || light === "low" ? { ...g, top: "#74858f", low: "#b4c0c5", far: "#8b9aa1" } : g;
  }
  return g;
}
