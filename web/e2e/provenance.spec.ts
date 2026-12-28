import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const pages = [
  "",
  "metrics/canopy/",
  "metrics/greenspace/",
  "metrics/home_energy/",
  "metrics/solar_pv/",
  "metrics/heat_pump/",
];

// Provenance gate (development-plan.md Phase 5): zero exceptions.
for (const route of pages) {
  test(`/${route}: every [data-value] has a provenance element with source, geography, year`, async ({
    page,
  }) => {
    await page.goto(route);
    const problems = await page.evaluate(() => {
      const out: string[] = [];
      const els = document.querySelectorAll("[data-value]");
      if (els.length === 0) out.push("no [data-value] elements found");
      els.forEach((el) => {
        const id = el.getAttribute("data-prov-id");
        const prov = id ? document.getElementById(id) : null;
        if (!prov || !prov.classList.contains("provenance")) {
          out.push(
            `no provenance for ${id ?? "(no id)"}: ${el.textContent?.trim().slice(0, 40)}`,
          );
          return;
        }
        for (const f of ["source", "geography", "year"]) {
          const t = prov
            .querySelector(`[data-field="${f}"]`)
            ?.textContent?.trim();
          if (!t) out.push(`${id}: empty ${f}`);
        }
      });
      return out;
    });
    expect(problems).toEqual([]);
  });
}

test("provenance ids are unique per page", async ({ page }) => {
  for (const route of pages) {
    await page.goto(route);
    const dupes = await page.evaluate(() => {
      const seen = new Set<string>();
      const d: string[] = [];
      document.querySelectorAll("[id]").forEach((e) => {
        if (seen.has(e.id)) d.push(e.id);
        seen.add(e.id);
      });
      return d;
    });
    expect(dupes, route).toEqual([]);
  }
});

// Three-points rule (ADR-0014, ADR-0020): every full chart has Cholsey, at least one
// comparator and a district or national reference. The short trend shows Cholsey, the
// district and England, and must have its full chart on the same page.
for (const route of pages.filter((r) => r.startsWith("metrics/"))) {
  test(`/${route}: charts satisfy the three-points rule`, async ({ page }) => {
    await page.goto(route);
    const rolesOf = (l: import("@playwright/test").Locator) =>
      l
        .locator("[data-role]")
        .evaluateAll((els) => [
          ...new Set(els.map((e) => e.getAttribute("data-role"))),
        ]);
    const full = page.locator("figure.chart:not([data-scope=core])");
    expect(await full.count()).toBeGreaterThanOrEqual(1);
    for (const chart of await full.all()) {
      const roles = await rolesOf(chart);
      expect(roles).toContain("subject");
      expect(roles.some((r) => r === "district" || r === "national")).toBe(
        true,
      );
      expect(roles).toContain("comparator");
    }
    for (const chart of await page
      .locator("figure.chart[data-scope=core]")
      .all()) {
      expect((await rolesOf(chart)).sort()).toEqual([
        "district",
        "national",
        "subject",
      ]);
      const metric = await chart.getAttribute("data-metric");
      await expect(
        page.locator(
          `[data-detail] figure[data-scope=all][data-metric=${metric}]`,
        ),
      ).toHaveCount(1);
    }
    // Every metric also has all its parishes in a bar chart under the detail.
    const sections = await page.locator("[data-metric-section]").count();
    await expect(
      page.locator("[data-detail] figure[data-chart=bars]"),
    ).toHaveCount(sections);
  });
}

test("comparison years equal the data's latest year, not the calendar year", async ({
  page,
}) => {
  const metrics = JSON.parse(
    readFileSync(new URL("../src/data/metrics.json", import.meta.url), "utf-8"),
  ) as Record<string, Array<{ area_code: string; year: number }>>;
  let checked = 0;
  for (const route of pages.filter((r) => r.startsWith("metrics/"))) {
    await page.goto(route);
    for (const strip of await page.locator("[data-strip]").all()) {
      const metric = (await strip.getAttribute("data-strip"))!;
      const max = Math.max(
        ...metrics[metric]
          .filter((r) => r.area_code === "E04012474")
          .map((r) => r.year),
      );
      await expect(strip.locator("[data-strip-year]")).toHaveText(String(max));
      checked++;
    }
  }
  expect(checked).toBe(6);
});

test("a calculated change shows both source figures", async ({ page }) => {
  await page.goto("");
  const id = await page
    .locator("[data-story=energy] [data-headline]")
    .getAttribute("data-prov-id");
  const from = page.locator(`[id="${id}"] [data-field="calculated-from"]`);
  await expect(from).toContainText("4,456 kWh per home per year (2015)");
  await expect(from).toContainText("3,682 kWh per home per year (2024)");
});

test("hover/focus on a chart mark shows its provenance", async ({ page }) => {
  await page.goto("metrics/canopy/");
  await page.locator("[data-detail] > summary").click();
  const mark = page.locator("figure[data-chart=bars] .mark").first();
  await mark.focus();
  await expect(
    page.locator("figure[data-chart=bars] .chart-detail dl"),
  ).toContainText("Geography used");
});

test("every Cholsey headline built on an estimate carries the ~ mark", async ({
  page,
}) => {
  for (const route of pages) {
    await page.goto(route);
    const unmarked = await page.evaluate(() =>
      [
        ...document.querySelectorAll("[data-headline], .support [data-value]"),
      ].flatMap((el) => {
        const flag = document
          .getElementById(el.getAttribute("data-prov-id")!)
          ?.querySelector('[data-field="flag"]')
          ?.textContent?.trim();
        return flag !== "none" && !el.querySelector(".est")
          ? [el.textContent]
          : [];
      }),
    );
    expect(unmarked, route).toEqual([]);
  }
});

test("opening a source button puts the source under the row, not beside it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("metrics/home_energy/");
  const strip = page.locator(".strip-i").first();
  const row = strip.locator(".strip-row").first();
  const bar = row.locator(".strip-track");
  const top = async () =>
    (await bar.boundingBox())!.y - (await row.boundingBox())!.y;
  const before = await top();
  await row.locator("summary").click();
  const dl = (await row.locator("dl").boundingBox())!;
  expect(Math.abs((await top()) - before)).toBeLessThan(3);
  expect(dl.width).toBeGreaterThan(300);
  expect(dl.y).toBeGreaterThan((await bar.boundingBox())!.y);
});
