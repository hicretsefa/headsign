// makes the icons, the link preview and the readme screenshots from the real app.
// needs the app running:  npm run build && npm start,  then  node scripts/pictures.ts
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3101";
const browser = await chromium.launch({ channel: "chrome" });
mkdirSync("docs", { recursive: true });

const icon = readFileSync("app/icon.svg", "utf8");
for (const [size, file, pad] of [
  [180, "app/apple-icon.png", 0.08],
  [192, "public/icon-192.png", 0.1],
  [512, "public/icon-512.png", 0.1],
] as const) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<body style="margin:0;background:#8cc3e6;display:grid;place-items:center;height:100vh"><div style="width:${100 - pad * 200}%">${icon}</div>`,
  );
  await page.screenshot({ path: file });
  await page.close();
}

async function shot(path: string, file: string, width: number, height: number, scale = 1, before?: string) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  await page.goto(base + path);
  await page.waitForTimeout(5000);
  if (before) await page.evaluate(before);
  await page.waitForTimeout(700);
  await page.screenshot({
    path: file,
    type: file.endsWith(".jpg") ? "jpeg" : "png",
    quality: file.endsWith(".jpg") ? 86 : undefined,
  });
  await ctx.close();
  console.log("saved", file);
}

const what = process.argv.slice(2);
const want = (n: string) => !what.length || what.includes(n);
if (want("og")) await shot("/davis", "public/og.png", 1200, 630);
if (want("readme")) {
  await shot("/davis", "docs/davis.jpg", 1440, 900, 1.5);
  await shot("/hmc", "docs/phone.jpg", 390, 844, 2);
  await shot("/sign/hmc", "docs/wall.jpg", 1440, 810, 1);
  await shot(
    "/davis",
    "docs/hop.jpg",
    1240,
    860,
    1,
    "document.documentElement.style.scrollBehavior='auto';document.querySelector('#hop').scrollIntoView()",
  );
}
await browser.close();
