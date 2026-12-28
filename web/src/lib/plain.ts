/** Everyday wording for a metric's figures (ADR-0020). Everything here is
 * rounded or calculated from rows in the dataset; nothing is typed in. */
import { areaCodesByRole, dataset, getLatest, getSeries } from "./data";
import type { Dataset } from "./data";
import type { MetricDef, MetricRow } from "./types";

/** The three areas shown in every short comparison. */
export function coreAreas(
  ds: Dataset = dataset,
): Array<{ code: string; name: string; role: string }> {
  return (["subject", "district", "national"] as const).flatMap((role) =>
    areaCodesByRole(role, ds).map((code) => ({
      code,
      name: ds.areas[code].name,
      role,
    })),
  );
}

export interface Change {
  from: MetricRow;
  to: MetricRow;
  pct: number;
}

/** Each core area's change over the longest span that all of them cover, so
 * the changes are like for like. Empty if there is no such span. */
export function changes(
  metricId: string,
  ds: Dataset = dataset,
): Map<string, Change> {
  const series = coreAreas(ds)
    .map((a) => ({ code: a.code, rows: getSeries(metricId, a.code, ds) }))
    .filter((s) => s.rows.length > 0);
  const out = new Map<string, Change>();
  if (series.length === 0) return out;
  const shared = series
    .map((s) => s.rows.map((r) => r.year))
    .reduce((a, b) => a.filter((y) => b.includes(y)));
  const start = Math.min(...shared);
  const end = Math.max(...shared);
  if (shared.length < 2) return out;
  for (const s of series) {
    const from = s.rows.find((r) => r.year === start)!;
    const to = s.rows.find((r) => r.year === end)!;
    if (from.value === 0) continue;
    out.set(s.code, {
      from,
      to,
      pct: ((to.value - from.value) / Math.abs(from.value)) * 100,
    });
  }
  return out;
}

/** "17% less", "3% more" or "no change", from a signed percentage. */
export function changeWords(pct: number): string {
  const n = Math.round(Math.abs(pct));
  return n === 0 ? "no change" : `${n}% ${pct < 0 ? "less" : "more"}`;
}

/** 10.8 -> "1 in 9". Shares over half stay as a percentage. */
export function oneInN(pct: number): string {
  if (pct <= 0) return "No";
  if (pct > 50) return `${Math.round(pct)}%`;
  return `1 in ${Math.round(100 / pct)}`;
}

export interface PlainStat {
  /** The big part, e.g. "1 in 9". */
  lead: string;
  /** The rest of the sentence, e.g. "homes have solar panels". */
  rest: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function plainStat(
  def: MetricDef,
  row: MetricRow,
  change?: Change,
  /** Year already given beside this figure, so it need not be repeated. */
  knownSince?: number,
): PlainStat {
  const { rule, noun } = def.plain;
  switch (rule) {
    case "change_since_first": {
      if (!change)
        return {
          lead: `${Math.round(row.value).toLocaleString("en-GB")} kWh`,
          rest: `of ${noun} per home in a year`,
        };
      const words = changeWords(change.pct);
      return words === "no change"
        ? {
            lead: "No change",
            rest: `in ${noun} per home since ${change.from.year}`,
          }
        : {
            lead: cap(words),
            rest:
              change.from.year === knownSince
                ? `${noun} per home too`
                : `${noun} per home than in ${change.from.year}`,
          };
    }
    case "one_in_n":
      return {
        lead: oneInN(row.value),
        rest: `${row.value > 50 ? "of " : ""}homes have ${noun}`,
      };
    case "percent":
      return {
        lead: `${Math.round(row.value)}%`,
        rest: `of the land is under ${noun}`,
      };
    case "m2_each":
      return {
        lead: `${Math.round(row.value)} m²`,
        rest: `of ${noun} for each resident`,
      };
  }
}

/** The headline for Cholsey, with the rows it is worked out from. */
export function cholseyStat(metricId: string, ds: Dataset = dataset) {
  const def = ds.config.metrics[metricId];
  const code = areaCodesByRole("subject", ds)[0];
  const row = getLatest(metricId, code, ds);
  if (!row) return undefined;
  const change =
    def.plain.rule === "change_since_first"
      ? changes(metricId, ds).get(code)
      : undefined;
  // An estimate at either end of a change makes the change an estimate.
  const estimate = [row, change?.from, change?.to].some(
    (r) => r !== undefined && r.flag !== "none",
  );
  return { row, change, estimate, stat: plainStat(def, row, change) };
}
