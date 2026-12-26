import { CAMPUS_IDS, CAMPUSES, type CampusId } from "./campuses.ts";

export type SkyKind = "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";
export type Sky = { kind: SkyKind; temp: number; wind: number; night: boolean; heavy: boolean; ground: number };

/** open-meteo uses wmo weather codes, theres like 28 of them and we care about 6 */
export function kindOf(code: number): { kind: SkyKind; heavy: boolean } {
  if (code >= 95) return { kind: "storm", heavy: true };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return { kind: "snow", heavy: code === 75 || code === 86 };
  if (code >= 51) return { kind: "rain", heavy: code === 65 || code === 67 || code === 82 };
  if (code === 45 || code === 48) return { kind: "fog", heavy: false };
  return { kind: code >= 2 ? "cloudy" : "clear", heavy: false };
}

export async function getSky(): Promise<Record<CampusId, Sky> | null> {
  const q = new URLSearchParams({
    latitude: CAMPUS_IDS.map((c) => CAMPUSES[c].lat).join(","),
    longitude: CAMPUS_IDS.map((c) => CAMPUSES[c].lon).join(","),
    current: "temperature_2m,weather_code,is_day,wind_speed_10m,snow_depth",
    timezone: "America/Toronto",
  });
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const list = (await res.json()) as { current: Record<string, number> }[];
    return Object.fromEntries(
      CAMPUS_IDS.map((c, i) => {
        const x = list[i].current;
        return [
          c,
          {
            ...kindOf(x.weather_code),
            temp: Math.round(x.temperature_2m),
            wind: Math.round(x.wind_speed_10m),
            night: x.is_day === 0,
            ground: x.snow_depth ?? 0,
          },
        ];
      }),
    ) as Record<CampusId, Sky>;
  } catch {
    return null; // no weather, the bus just drives in a normal day
  }
}
