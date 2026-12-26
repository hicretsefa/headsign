// maplibre 6 loads its worker from a url and turbopack cant find it by itself, so we just serve it
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/vendor/maplibre-worker.mjs");
