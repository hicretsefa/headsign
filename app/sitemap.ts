import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["davis", "hmc", "trafalgar", "sign/davis", "sign/hmc", "sign/trafalgar", "say"].map((p) => ({
    url: `https://headsign.vercel.app/${p}`,
  }));
}
