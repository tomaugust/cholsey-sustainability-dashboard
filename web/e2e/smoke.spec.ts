import { expect, test } from "@playwright/test";

const routes = [
  "",
  "metrics/canopy/",
  "metrics/greenspace/",
  "metrics/home_energy/",
  "metrics/solar_pv/",
  "metrics/heat_pump/",
  "methodology/",
  "glossary/",
  "about/",
];

for (const route of routes) {
  test(`/${route} loads with one h1 and no console errors`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on(
      "response",
      (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`),
    );
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main#main")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("every nav link resolves", async ({ page, request }) => {
  await page.goto("");
  const hrefs = await page
    .locator("nav a")
    .evaluateAll((as) => [
      ...new Set(as.map((a) => (a as HTMLAnchorElement).href)),
    ]);
  // Every page is reachable from the header or the footer.
  expect(hrefs.length).toBe(routes.length);
  for (const h of hrefs) expect((await request.get(h)).status()).toBe(200);
});

test("home page tells three stories, each with an action and a way to more", async ({
  page,
}) => {
  await page.goto("");
  const cards = page.locator("[data-story]");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await expect(card.locator("[data-headline]")).toHaveCount(1);
    await expect(card.locator("a.action")).toHaveCount(1);
    expect(
      await card.locator('.story-links a[href*="/metrics/"]').count(),
    ).toBeGreaterThan(0);
  }
  await expect(page.locator("[data-answer]")).not.toBeEmpty();
});

test("each metric page shows its explainer and 2-4 opportunities", async ({
  page,
}) => {
  for (const route of [
    "metrics/canopy/",
    "metrics/home_energy/",
    "metrics/heat_pump/",
  ]) {
    await page.goto(route);
    const sections = page.locator("[data-metric-section]");
    expect(await sections.count()).toBeGreaterThan(0);
    for (let i = 0; i < (await sections.count()); i++) {
      const s = sections.nth(i);
      expect(
        await s.locator("[data-content=what-this-means] p").count(),
      ).toBeGreaterThan(0);
    }
    // Actions are listed once per page, so metrics that share one don't repeat it.
    const links = await page
      .locator("[data-content=opportunities] li a")
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(links.length).toBeGreaterThanOrEqual(2);
    expect(links.length).toBeLessThanOrEqual(4);
    expect(new Set(links).size).toBe(links.length);
  }
});
