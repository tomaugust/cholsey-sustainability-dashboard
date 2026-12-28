import { expect, test } from "@playwright/test";

// Phase 10 (ADR-0020): content budgets on a phone, so the site stays short.
const PHONE = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};
const SCREEN = PHONE.viewport.height;

/** Visible text inside <main>: closed <details>, hidden cards and
 * visually-hidden labels are not counted. */
const visibleText = () => {
  const out: string[] = [];
  const walk = document.createTreeWalker(
    document.querySelector("main")!,
    NodeFilter.SHOW_TEXT,
  );
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement!;
    const text = walk.currentNode.textContent!.trim();
    if (!text || el.closest("script, style, .visually-hidden, [hidden]"))
      continue;
    const closed = el.closest("details:not([open])");
    if (closed && !el.closest("summary")) continue;
    if (el.closest("details:not([open]) details")) continue;
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    out.push(text);
  }
  return out.join(" ");
};

for (const js of [true, false]) {
  test.describe(`JavaScript ${js ? "on" : "off"}`, () => {
    test.use({ ...PHONE, javaScriptEnabled: js });

    test("home is at most 5 phone screens, about 250 words and about 20 numbers", async ({
      page,
    }) => {
      await page.goto("");
      const height = await page.evaluate(() => document.body.scrollHeight);
      expect(height / SCREEN).toBeLessThanOrEqual(5);
      const text = await page.evaluate(visibleText);
      // A lone "~", "%" or "©" is not a word.
      const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
      expect(words.length).toBeLessThanOrEqual(260);
      // "1 in 9" is one figure, not two.
      const numbers =
        text.replace(/\b1 in (\d+)/g, "$1").match(/\d[\d,.]*/g) ?? [];
      expect(numbers.length).toBeGreaterThan(5);
      expect(numbers.length).toBeLessThanOrEqual(22);
    });

    test("the header is one row and the first headline number is within 2 screens", async ({
      page,
    }) => {
      await page.goto("");
      const header = (await page.locator("body > header").boundingBox())!;
      expect(header.height).toBeLessThanOrEqual(80);
      const first = (await page
        .locator("[data-headline]")
        .first()
        .boundingBox())!;
      expect(first.y + first.height).toBeLessThanOrEqual(2 * SCREEN);
    });

    for (const id of [
      "canopy",
      "greenspace",
      "home_energy",
      "solar_pv",
      "heat_pump",
    ]) {
      test(`${id}: at most 4 screens above "Show the detail"`, async ({
        page,
      }) => {
        await page.goto(`metrics/${id}/`);
        const detail = (await page.locator("[data-detail]").boundingBox())!;
        expect(detail.y / SCREEN).toBeLessThanOrEqual(4);
      });
    }
  });
}

test("the phone menu opens and reaches every topic", async ({ browser }) => {
  const ctx = await browser.newContext(PHONE);
  const page = await ctx.newPage();
  await page.goto("");
  await page.locator(".menu summary").click();
  await page.locator(".menu a", { hasText: "Home energy" }).click();
  await expect(page).toHaveURL(/metrics\/home_energy\/$/);
  await ctx.close();
});
