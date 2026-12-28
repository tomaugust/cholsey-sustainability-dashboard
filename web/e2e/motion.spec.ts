import { expect, test } from "@playwright/test";

test("counted numbers end on exactly the formatted data value", async ({
  page,
}) => {
  await page.goto("");
  for (const strip of await page.locator(".strip").all())
    await strip.scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () => {
      const els = [
        ...document.querySelectorAll<HTMLElement>(".strip [data-countup]"),
      ];
      return (
        els.length > 5 &&
        els.every((e) => {
          const d = Number(e.dataset.digits);
          const expected = new Intl.NumberFormat("en-GB", {
            minimumFractionDigits: d,
            maximumFractionDigits: d,
          }).format(Number(e.dataset.countup));
          return e.textContent === expected;
        })
      );
    },
    undefined,
    { timeout: 20_000 },
  );
});

test("reduced motion shows everything immediately", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("");
  await expect(page.locator(".strip").first()).toHaveClass(/\bin\b/);
  await expect(page.locator("[data-story]").last()).toHaveCSS("opacity", "1");
  await ctx.close();
});

test("year scrubber moves the cursor and reads out sourced figures", async ({
  page,
}) => {
  await page.goto("metrics/home_energy/");
  await page.locator("[data-detail] > summary").click();
  const fig = page
    .locator("figure.chart[data-chart=trend][data-scope=all]")
    .first();
  const scrub = fig.locator("[data-scrub]");
  await expect(scrub).toBeVisible();
  const input = scrub.locator("input");
  const year = String(Number(await input.getAttribute("max")) - 3);
  await input.fill(year);
  await expect(fig.locator(".readout")).toContainText(`${year}:`);
  const items = fig.locator(".readout-item");
  expect(await items.count()).toBeGreaterThanOrEqual(2);
  for (const id of await items.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-prov-id")),
  )) {
    await expect(page.locator(`[id="${id}"].provenance`)).toHaveCount(1);
  }
  await scrub.locator(".play").click();
  await expect(scrub.locator(".play")).toHaveText("Pause");
  await scrub.locator(".play").click();
  await expect(scrub.locator(".play")).toHaveText("Play");
});

test("each home story compares Cholsey, the district and England, with provenance", async ({
  page,
}) => {
  await page.goto("");
  const strips = page.locator(".strip");
  expect(await strips.count()).toBe(3);
  for (const strip of await strips.all()) {
    const rows = await strip.locator(".strip-row").evaluateAll((els) =>
      els.map((e) => ({
        role: e.getAttribute("data-role"),
        id: e.querySelector("[data-prov-id]")?.getAttribute("data-prov-id"),
      })),
    );
    expect(rows.map((r) => r.role)).toEqual([
      "subject",
      "district",
      "national",
    ]);
    for (const { id } of rows)
      await expect(page.locator(`[id="${id}"].provenance`)).toHaveCount(1);
  }
});

test("bars still show if the script files never load", async ({ page }) => {
  await page.route("**/*.js", (r) => r.abort());
  await page.goto("");
  await expect
    .poll(
      () =>
        page
          .locator(".strip-bar")
          .evaluateAll((els) =>
            els.every((e) => e.getBoundingClientRect().width > 0),
          ),
      { timeout: 8000 },
    )
    .toBe(true);
});
