import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** the page should never complain in the console, no matter what the transit feeds are doing today */
function watch(page: Page) {
  const bad: string[] = [];
  page.on("pageerror", (e) => bad.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/webgl|GPU|tiles\.openfreemap|Failed to load resource/i.test(m.text()))
      bad.push(m.text());
  });
  return bad;
}

test("shows whats leaving and never errors", async ({ page }) => {
  const bad = watch(page);
  await page.goto("/davis");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Leaving Davis");
  await expect(page.getByRole("img", { name: /bus sign|to /i }).first()).toBeVisible();
  await expect(
    page
      .locator("li")
      .filter({ hasText: /min|now|:\d\d|Suspicious/ })
      .first(),
  ).toBeVisible();
  await page.waitForTimeout(1500);
  expect(bad).toEqual([]);
});

test("licence plates switch campus and it remembers", async ({ page }) => {
  await page.goto("/davis");
  await page.getByTitle("Hazel McCallion campus").click();
  await expect(page).toHaveURL(/\/hmc$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Leaving Hazel McCallion");
  await page.goto("/");
  await expect(page).toHaveURL(/\/hmc$/);
});

test("picking a bus puts it on the sign", async ({ page }) => {
  await page.goto("/hmc");
  const row = page
    .locator("button[aria-pressed=false]")
    .filter({ has: page.locator("strong") })
    .nth(3);
  test.skip((await row.count()) === 0, "middle of the night, no buses to click");
  const to = await row.locator("strong").innerText();
  await row.click();
  await expect(page.locator("canvas[role=img]").first()).toHaveAttribute(
    "aria-label",
    new RegExp(to.replace(/[^\w ]/g, ".")),
  );
});

test("starred buses survive a reload", async ({ page }) => {
  await page.goto("/hmc");
  const star = page.getByRole("button", { name: /^Save .* to my buses/ }).first();
  test.skip((await star.count()) === 0, "no buses rn");
  await star.click();
  await page.reload();
  await page.getByRole("button", { name: "my buses", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Remove .* from my buses/ }).first()).toBeVisible();
});

test("campus to campus answers something for every pair", async ({ page, request }) => {
  for (const from of ["davis", "hmc", "trafalgar"]) {
    for (const to of ["davis", "hmc", "trafalgar"]) {
      const res = await request.get(`/api/hops?from=${from}&to=${to}`);
      expect(res.status()).toBe(from === to ? 400 : 200);
    }
  }
  await page.goto("/davis");
  await page.locator("#hop select").first().selectOption("trafalgar");
  await page.locator("#hop select").last().selectOption("hmc");
  await expect(
    page
      .locator("#hop")
      .getByText(/You're at Hazel McCallion|No way to get there/)
      .first(),
  ).toBeAttached();
});

test("your own sign ends up in the link", async ({ page, request }) => {
  await page.goto("/say");
  await page.getByLabel("Route").fill("99");
  await page.getByLabel("Going to").fill("the moon");
  await expect(page).toHaveURL(/n=99&t=the\+moon/);
  const png = await request.get("/say/card?n=99&t=the+moon");
  expect(png.headers()["content-type"]).toBe("image/png");
});

test("wall sign fills the screen", async ({ page }) => {
  await page.goto("/sign/trafalgar");
  const box = await page.locator("canvas").boundingBox();
  const view = page.viewportSize();
  expect(box?.width).toBeGreaterThanOrEqual((view?.width ?? 0) - 1);
  expect(box?.height).toBeGreaterThan((view?.height ?? 0) * 0.85);
});

test("wrong turns get a 404", async ({ page }) => {
  const res = await page.goto("/nope/nope");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("This page isn't on any route")).toBeVisible();
});

test("the important stuff is on screen without scrolling", async ({ page }) => {
  await page.goto("/davis");
  for (const el of [page.getByTitle("Trafalgar campus"), page.getByText("min walk")]) {
    await expect(el).toBeInViewport();
  }
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(sideways).toBeLessThanOrEqual(0);
});

test("the recommended bus is actually visible in the list", async ({ page }) => {
  await page.goto("/hmc");
  const picked = page.locator("li[data-on]");
  test.skip((await picked.count()) === 0, "no buses rn");
  await expect(picked).toBeInViewport();
});

for (const path of ["/davis", "/say", "/sign/davis", "/nope"]) {
  test(`axe is happy with ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(800);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
}

test("other pages can read the board, nothing else", async ({ request }) => {
  const board = await request.get("/api/board/davis");
  expect(board.headers()["access-control-allow-origin"]).toBe("*");
  const late = await request.get("/api/late/davis");
  expect(late.headers()["access-control-allow-origin"]).toBeUndefined();
});

test("the map waits until you can see it", async ({ page }) => {
  await page.goto("/davis");
  const map = page.locator("canvas.maplibregl-canvas");
  if (test.info().project.name === "phone") {
    await page.waitForTimeout(1500);
    await expect(map).toHaveCount(0);
    await page.mouse.wheel(0, 500);
  }
  await expect(map).toBeVisible({ timeout: 15_000 });
});

test("the sign works as a picture in a readme", async ({ page, request, baseURL }) => {
  const url = `${baseURL}/sign.svg?campus=davis&n=hi&t=<script>alert(1)</script>`;
  const res = await request.get(url);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  expect(await res.text()).not.toContain("script"); // the text only ever turns into dots

  await page.goto("/say");
  const size = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  }, url);
  expect(size[0] / size[1]).toBeCloseTo(960 / 214, 1);
});
