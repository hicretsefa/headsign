import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  async headers() {
    return [
      {
        // pages are rendered with a live board in them. let the cdn hold on to that for a few seconds
        // so a link going around in a group chat doesnt hammer the transit feeds
        source: "/:path(|davis|hmc|trafalgar|sign/davis|sign/hmc|sign/trafalgar)",
        headers: [{ key: "Vercel-CDN-Cache-Control", value: "s-maxage=15, stale-while-revalidate=60" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
