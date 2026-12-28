/** Rows for the Cholsey / district / England comparison bars. */
import { provId } from "./chart";
import { dataset, getLatest, type Dataset } from "./data";
import { digitsFor, formatNumber, shortSuffix } from "./format";
import { changes, coreAreas, type Change } from "./plain";
import type { MetricRow } from "./types";

export interface StripRow {
  role: string;
  name: string;
  /** Signed value the bar is drawn from. */
  value: number;
  /** Number to count up to, its text, and what follows it. */
  num: number;
  digits: number;
  text: string;
  suffix: string;
  /** True when the figure (or either end of a change) carries a flag. */
  estimate: boolean;
  years: string;
  provId: string;
  row?: MetricRow;
  change?: Change;
}

export function changeProvId(ctx: string, c: Change): string {
  return `${provId(ctx, c.to)}-since-${c.from.year}`;
}

/** Latest level for each area. */
export function levelRows(
  metricId: string,
  ctx: string,
  ds: Dataset = dataset,
): StripRow[] {
  return coreAreas(ds).flatMap((a) => {
    const row = getLatest(metricId, a.code, ds);
    if (!row) return [];
    return [
      {
        role: a.role,
        name: a.name,
        value: row.value,
        num: row.value,
        digits: digitsFor(row.value),
        text: formatNumber(row.value),
        suffix: shortSuffix(row.unit),
        estimate: row.flag !== "none",
        years: String(row.year),
        provId: provId(ctx, row),
        row,
      },
    ];
  });
}

/** Percentage change for each area over their shared years. */
export function changeRows(
  metricId: string,
  ctx: string,
  ds: Dataset = dataset,
): StripRow[] {
  const all = changes(metricId, ds);
  return coreAreas(ds).flatMap((a) => {
    const change = all.get(a.code);
    if (!change) return [];
    const num = Math.round(Math.abs(change.pct));
    return [
      {
        role: a.role,
        name: a.name,
        value: change.pct,
        num,
        digits: 0,
        text: String(num),
        suffix: num === 0 ? "%" : `% ${change.pct < 0 ? "less" : "more"}`,
        estimate: change.from.flag !== "none" || change.to.flag !== "none",
        years: `${change.from.year} to ${change.to.year}`,
        provId: changeProvId(ctx, change),
        change,
      },
    ];
  });
}

/** Bar geometry in percent. Bars start at zero; if some values rise and some
 * fall, zero sits part-way along so the two directions never look alike. */
export function barGeometry(values: number[]): Array<{ x: number; w: number }> {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const span = hi - lo || 1;
  const mixed = lo < 0 && hi > 0;
  return values.map((v) => ({
    x: mixed ? ((Math.min(v, 0) - lo) / span) * 100 : 0,
    w: (Math.abs(v) / span) * 100,
  }));
}
