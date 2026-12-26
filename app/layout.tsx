import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

// overpass is the open version of highway gothic, the font on every road sign in ontario
const overpass = localFont({ src: "./fonts/overpass.woff2", variable: "--overpass", weight: "100 900" });

const SITE = process.env.NEXT_PUBLIC_SITE ?? "https://headsign.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Headsign · live buses for Sheridan's campuses",
  description:
    "A flip-dot bus sign for Davis, HMC and Trafalgar. Live times from Brampton Transit, MiWay and Oakville Transit, plus how to get from one campus to another.",
  openGraph: { type: "website", siteName: "Headsign", images: ["/og.png"] },
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: "Headsign", capable: true, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#080a0a",
  viewportFit: "cover",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={overpass.variable} suppressHydrationWarning>
      <head>
        {/* came back to the homepage? go straight to your campus, before anything paints */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: static string, nothing from the user goes in here
          dangerouslySetInnerHTML={{
            __html: `try{var c=localStorage.getItem("campus");if(location.pathname==="/"&&/^(hmc|trafalgar)$/.test(c))location.replace("/"+c+location.hash)}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
