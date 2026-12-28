import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

// End-to-end proof there are no hard-coded numbers: build the site against a
// fixture copy of the JSON with one changed value and check it appears.
describe("fixture build", () => {
  it(
    "shows a changed JSON value on the built pages",
    { timeout: 120_000 },
    () => {
      const dir = mkdtempSync(path.join(tmpdir(), "site-data-"));
      cpSync("src/data", dir, { recursive: true });
      const file = path.join(dir, "metrics.json");
      const metrics = JSON.parse(readFileSync(file, "utf-8"));
      const rows = metrics.solar_pv.filter(
        (r: { area_code: string }) => r.area_code === "E04012474",
      );
      rows[rows.length - 1].value = 77.7;
      for (const r of metrics.heat_pump)
        if (r.area_code === "E04012474") r.value = 0.1;
      // A parish with no figure must read "No data", never zero.
      metrics.solar_pv = metrics.solar_pv.filter(
        (r: { area_name: string }) => r.area_name !== "Aldworth",
      );
      writeFileSync(file, JSON.stringify(metrics));

      const out = path.join(dir, "dist");
      execFileSync("npx", ["astro", "build", "--outDir", out], {
        env: { ...process.env, SITE_DATA_DIR: dir },
        stdio: "pipe",
      });

      const home = readFileSync(path.join(out, "index.html"), "utf-8");
      const detail = readFileSync(
        path.join(out, "metrics/solar_pv/index.html"),
        "utf-8",
      );
      // The rounded headline, the exact figure and the wording all follow the data.
      expect(home).toMatch(
        /<strong>\s*<span class="est">~<\/span>\s*78%\s*<\/strong>\s*of homes have solar panels/,
      );
      expect(home).toMatch(/77\.7\s*(<[^>]+>\s*)*%/);
      expect(home).toContain(
        "ahead of England on solar panels and behind England on heat pumps",
      );
      expect(detail).toMatch(/77\.7\s*(<[^>]+>\s*)*%/);
      expect(detail).toMatch(/pin-value pin-none[^>]*>\s*No data/);
      expect(readdirSync(out)).toContain("methodology");
    },
  );
});
