import type { StyleSpecification } from "maplibre-gl";

// openfreemap serves the tiles for free with no key (bless them), the look is ours.
// its basically a windshield at night: roads slightly lighter than the ground and nothing else shouting

const GROUND = "#14191b";
const HALO = { "text-halo-color": GROUND, "text-halo-width": 1.4 };
const byZoom = (...stops: number[]) => ["interpolate", ["exponential", 1.5], ["zoom"], ...stops] as unknown as number;

export const mapStyle: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: { omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": GROUND } },
    {
      id: "green",
      type: "fill",
      source: "omt",
      "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass"]]],
      paint: { "fill-color": "#1a2521", "fill-opacity": 0.8 },
    },
    {
      id: "park",
      type: "fill",
      source: "omt",
      "source-layer": "park",
      paint: { "fill-color": "#1a2721" },
    },
    {
      id: "water",
      type: "fill",
      source: "omt",
      "source-layer": "water",
      paint: { "fill-color": "#0c1d28" },
    },
    {
      id: "stream",
      type: "line",
      source: "omt",
      "source-layer": "waterway",
      paint: { "line-color": "#0f2431", "line-width": 1.2 },
    },
    {
      id: "building",
      type: "fill",
      source: "omt",
      "source-layer": "building",
      minzoom: 14,
      paint: { "fill-color": "#1f2629" },
    },
    {
      id: "small-roads",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["in", ["get", "class"], ["literal", ["minor", "service", "tertiary"]]],
      layout: { "line-cap": "round" },
      paint: { "line-color": "#262e31", "line-width": byZoom(12, 0.6, 15, 3.5, 18, 14) },
    },
    {
      id: "rail",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["==", ["get", "class"], "rail"],
      paint: { "line-color": "#333c40", "line-width": 1, "line-dasharray": [4, 3] },
    },
    {
      id: "main-roads",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["primary", "secondary"]]],
      layout: { "line-cap": "round" },
      paint: { "line-color": "#36424a", "line-width": byZoom(9, 0.8, 13, 3, 16, 9, 18, 18) },
    },
    {
      id: "highways",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk"]]],
      layout: { "line-cap": "round" },
      paint: { "line-color": "#4a5860", "line-width": byZoom(8, 1, 13, 4, 16, 11) },
    },
    {
      id: "road-names",
      type: "symbol",
      source: "omt",
      "source-layer": "transportation_name",
      minzoom: 12.5,
      filter: ["in", ["get", "class"], ["literal", ["primary", "secondary", "tertiary"]]],
      layout: {
        "symbol-placement": "line",
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
        "symbol-spacing": 320,
      },
      paint: { "text-color": "#83929a", ...HALO },
    },
    {
      id: "places",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      maxzoom: 13.5,
      filter: ["in", ["get", "class"], ["literal", ["city", "town", "suburb"]]],
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": ["Noto Sans Bold"],
        "text-size": 12,
      },
      paint: { "text-color": "#9aa8ae", ...HALO },
    },
  ],
};
