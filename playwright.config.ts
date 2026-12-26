import { defineConfig, devices } from "@playwright/test";

const ci = !!process.env.CI;
const base = process.env.BASE_URL ?? "http://localhost:3101";

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  retries: ci ? 2 : 0,
  reporter: ci ? "github" : "list",
  use: { baseURL: base, trace: "retain-on-failure", channel: ci ? undefined : "chrome" },
  projects: [
    {
      name: "laptop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 }, channel: ci ? undefined : "chrome" },
    },
    { name: "phone", use: { ...devices["Pixel 7"], channel: ci ? undefined : "chrome" } },
  ],
  // point BASE_URL at the live site to test that instead
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm run start", url: `${base}/api/board/davis`, reuseExistingServer: !ci, timeout: 60_000 },
});
