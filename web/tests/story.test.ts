import { describe, expect, it } from "vitest";
import { dataset } from "../src/lib/data";
import {
  changes,
  changeWords,
  cholseyStat,
  oneInN,
  plainStat,
} from "../src/lib/plain";
import { storySentence, supportLine, verdictLine } from "../src/lib/story";
import { barGeometry, changeRows, levelRows } from "../src/lib/strip";
import type { MetricRow } from "../src/lib/types";
import { withParked } from "./fixtures/withParked";

const CHOLSEY = "E04012474";
const parked = withParked();
const story = (id: string) => parked.config.stories.find((s) => s.id === id)!;
/** A copy of the dataset with Cholsey's rows for one metric changed. */
const withCholsey = (metric: string, f: (r: MetricRow) => void) => {
  const ds = withParked();
  ds.metrics[metric].filter((r) => r.area_code === CHOLSEY).forEach(f);
  return ds;
};

describe("plain units", () => {
  it("rounds a share to one in so many", () => {
    expect(oneInN(10.83)).toBe("1 in 9");
    expect(oneInN(2.81)).toBe("1 in 36");
    expect(oneInN(50)).toBe("1 in 2");
    expect(oneInN(60)).toBe("60%");
    expect(oneInN(0)).toBe("No");
  });
  it("words a change by its direction", () => {
    expect(changeWords(-17.4)).toBe("17% less");
    expect(changeWords(3.2)).toBe("3% more");
    expect(changeWords(-0.3)).toBe("no change");
  });
  it("compares every area over the same years", () => {
    const c = [...changes("electricity").values()];
    expect(c).toHaveLength(3);
    expect(new Set(c.map((x) => x.from.year)).size).toBe(1);
    expect(new Set(c.map((x) => x.to.year)).size).toBe(1);
  });
  it("gives no change when there is only one year", () => {
    expect(changes("canopy", parked).size).toBe(0);
  });
  it("matches the published figures for Cholsey", () => {
    expect(cholseyStat("electricity")!.stat).toEqual({
      lead: "17% less",
      rest: "electricity per home than in 2015",
    });
    expect(cholseyStat("gas")!.stat.lead).toBe("18% less");
    expect(cholseyStat("solar_pv")!.stat.lead).toBe("1 in 9");
    expect(cholseyStat("heat_pump")!.stat.lead).toBe("1 in 36");
    expect(cholseyStat("canopy", parked)!.stat.lead).toBe("10%");
    expect(cholseyStat("greenspace", parked)!.stat.lead).toBe("20 m²");
  });
  it("does not repeat a year that is already given", () => {
    const { row, change } = cholseyStat("gas")!;
    const def = dataset.config.metrics.gas;
    expect(plainStat(def, row, change, 2015).rest).toBe("gas per home too");
    expect(plainStat(def, row, change, 2014).rest).toContain("than in 2015");
  });
  it("marks a headline as an estimate if any row behind it is flagged", () => {
    for (const id of Object.keys(parked.config.metrics))
      expect(cholseyStat(id, parked)!.estimate, id).toBe(true);
    const clean = withCholsey("gas", (r) => (r.flag = "none"));
    expect(cholseyStat("gas", clean)!.estimate).toBe(false);
    const firstOnly = withCholsey("gas", (r) => {
      r.flag = r.year === 2015 ? "parish_estimate" : "none";
    });
    expect(cholseyStat("gas", firstOnly)!.estimate).toBe(true);
  });
  it("falls back to the level when no change can be worked out", () => {
    const def = dataset.config.metrics.gas;
    const row = { value: 11000.8, year: 2024 } as unknown as MetricRow;
    expect(plainStat(def, row).lead).toBe("11,001 kWh");
  });
});

describe("generated sentences", () => {
  it("the site tells the renewable story first, then energy use", () => {
    expect(dataset.config.stories.map((s) => s.id)).toEqual([
      "renewable",
      "energy",
    ]);
  });
  it("tell each story from the current data", () => {
    expect(storySentence(story("energy"))).toBe(
      "Homes here use less electricity and gas than they used to.",
    );
    expect(storySentence(story("renewable"))).toBe(
      "Cholsey is ahead of England on solar panels and heat pumps.",
    );
    expect(storySentence(story("nature"), parked)).toBe(
      "It has less tree cover and public green space than South Oxfordshire and England.",
    );
  });
  it("change when the data changes", () => {
    const up = withCholsey("gas", (r) => {
      if (r.year === 2024) r.value = 99999;
    });
    expect(storySentence(story("energy"), up)).toBe(
      "Homes here use less electricity and more gas than they used to.",
    );
    const behind = withCholsey("heat_pump", (r) => (r.value = 0.1));
    expect(storySentence(story("renewable"), behind)).toBe(
      "Cholsey is ahead of England on solar panels and behind England on heat pumps.",
    );
    const leafy = withCholsey("canopy", (r) => (r.value = 19));
    expect(storySentence(story("nature"), leafy)).toBe(
      "It has about as much tree cover as South Oxfordshire, more tree cover than England and less public green space than South Oxfordshire and England.",
    );
  });
  it("never judge weaker data, but do judge the rest", () => {
    for (const id of ["canopy", "greenspace"]) {
      expect(verdictLine(id, parked)).toBe(
        "Lower than South Oxfordshire and England.",
      );
    }
    expect(verdictLine("solar_pv")).toBe(
      "Similar to South Oxfordshire and better than England.",
    );
    const poor = withCholsey("solar_pv", (r) => (r.value = 1));
    expect(verdictLine("solar_pv", poor)).toContain("Worse than");
  });
  it("say nothing to compare when Cholsey has no figure", () => {
    const none = structuredClone(dataset);
    none.metrics.gas = none.metrics.gas.filter((r) => r.area_code !== CHOLSEY);
    expect(supportLine("gas", none)).toBe("");
  });
  it("supporting lines always state higher or lower", () => {
    expect(supportLine("gas")).toBe(
      "Use is now lower than South Oxfordshire and similar to England.",
    );
    expect(supportLine("heat_pump")).toBe(
      "Similar to South Oxfordshire and higher than England.",
    );
  });
});

describe("comparison bars", () => {
  it("always show Cholsey with the district and England", () => {
    for (const id of Object.keys(dataset.config.metrics))
      expect(levelRows(id, "t").map((r) => r.role)).toEqual([
        "subject",
        "district",
        "national",
      ]);
    expect(changeRows("electricity", "t")).toHaveLength(3);
  });
  it("start from zero, and split at zero when directions differ", () => {
    expect(barGeometry([5, 10])).toEqual([
      { x: 0, w: 50 },
      { x: 0, w: 100 },
    ]);
    expect(barGeometry([-5, -10])[0]).toEqual({ x: 0, w: 50 });
    expect(barGeometry([-5, 5])).toEqual([
      { x: 0, w: 50 },
      { x: 50, w: 50 },
    ]);
  });
});
