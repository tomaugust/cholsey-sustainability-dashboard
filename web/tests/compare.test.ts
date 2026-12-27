import { describe, expect, it } from "vitest";
import { compareValue } from "../src/lib/compare";
import { linear, niceTicks } from "../src/lib/chart";
import type { MetricRow } from "../src/lib/types";

describe("compareValue", () => {
  it("rates higher_is_better", () => {
    expect(compareValue(12, 10, "higher_is_better", 10).verdict).toBe("better");
  });
  it("is similar within the band, inclusive", () => {
    expect(compareValue(11, 10, "higher_is_better", 10).verdict).toBe(
      "similar",
    );
    expect(compareValue(9, 10, "lower_is_better", 10).verdict).toBe("similar");
  });
  it("lower_is_better flips better/worse", () => {
    expect(compareValue(5, 10, "lower_is_better", 10).verdict).toBe("better");
    expect(compareValue(15, 10, "lower_is_better", 10).verdict).toBe("worse");
    expect(compareValue(5, 10, "higher_is_better", 10).verdict).toBe("worse");
  });
  it("is not rated for neutral, missing or zero reference", () => {
    expect(compareValue(5, 10, "neutral", 10).verdict).toBe("not_rated");
    expect(compareValue(5, undefined, "higher_is_better", 10).verdict).toBe(
      "not_rated",
    );
    expect(compareValue(5, 0, "higher_is_better", 10).verdict).toBe(
      "not_rated",
    );
  });
});

describe("chart helpers", () => {
  it("maps a linear scale", () => {
    expect(linear([0, 10], [0, 100])(5)).toBe(50);
    expect(linear([3, 3], [0, 100])(3)).toBe(50);
  });
  it("produces nice ticks from zero", () => {
    const { top, ticks } = niceTicks(11001);
    expect(ticks[0]).toBe(0);
    expect(top).toBeGreaterThanOrEqual(11001);
    expect(ticks.at(-1)).toBe(top);
  });
});

import { rankSummary, trendSummary } from "../src/lib/narrative";

describe("summaries", () => {
  const r = (
    area_code: string,
    area_name: string,
    value: number,
    year = 2020,
  ) =>
    ({ area_code, area_name, value, year, unit: "%" }) as unknown as MetricRow;
  it("describes trends, single years and empty series", () => {
    expect(
      trendSummary("X", [r("a", "A", 1, 2010), r("a", "A", 2, 2020)]),
    ).toContain("rose from");
    expect(
      trendSummary("X", [r("a", "A", 3, 2010), r("a", "A", 2, 2020)]),
    ).toContain("fell from");
    expect(trendSummary("X", [r("a", "A", 1)])).toContain("only one year");
    expect(trendSummary("X", [])).toContain("no Cholsey data");
  });
  it("ranks Cholsey", () => {
    const rows = [r("a", "A", 1), r("c", "Cholsey", 5), r("b", "B", 9)];
    expect(rankSummary("X", rows, "c")).toContain("2nd highest of 3");
    expect(rankSummary("X", rows, "zz")).toContain("no Cholsey value");
    const tie = [r("a", "A", 5), r("c", "Cholsey", 5)];
    expect(rankSummary("X", tie, "c")).toContain(
      "1st highest of 2 areas with data, tied with A",
    );
  });
});

describe("flag labels", () => {
  it("distinguishes estimates from partial coverage", async () => {
    const { flagLabel } = await import("../src/lib/format");
    expect(flagLabel("parish_estimate")).toBe("Estimate");
    expect(flagLabel("partial_coverage")).toBe("Partial coverage");
    expect(flagLabel("none")).toBe("");
  });
});
