import type { Direction, MetricDef, MetricRow } from "./types";

export type Verdict = "better" | "similar" | "worse" | "not_rated";

export interface Comparison {
  verdict: Verdict;
  /** Signed % difference of value from the reference, undefined if reference is 0 or missing. */
  diffPct?: number;
}

/** Better/similar/worse versus one reference value, using the metric's
 * `direction` and `similar_band_pct` (config/metrics.yaml). A `neutral`
 * direction or a missing/zero reference is "not_rated", never guessed. */
export function compareValue(
  value: number,
  reference: number | undefined,
  direction: Direction,
  similarBandPct: number,
): Comparison {
  if (reference === undefined || reference === 0 || direction === "neutral") {
    return { verdict: "not_rated" };
  }
  const diffPct = ((value - reference) / Math.abs(reference)) * 100;
  if (Math.abs(diffPct) <= similarBandPct)
    return { verdict: "similar", diffPct };
  const higher = diffPct > 0;
  const better = direction === "higher_is_better" ? higher : !higher;
  return { verdict: better ? "better" : "worse", diffPct };
}

export function compareRows(
  row: MetricRow | undefined,
  reference: MetricRow | undefined,
  direction: Direction,
  similarBandPct: number,
): Comparison {
  if (!row) return { verdict: "not_rated" };
  return compareValue(row.value, reference?.value, direction, similarBandPct);
}

/** What the reader is told. Weaker data (`reliability` not normal) only ever
 * gets "higher" or "lower", never a judgement (ADR-0020). */
export type Relation = Verdict | "higher" | "lower";

export function relationTo(
  row: MetricRow | undefined,
  reference: MetricRow | undefined,
  def: MetricDef,
  /** Always say higher/lower, whatever the reliability. */
  factual = false,
): Relation {
  const { verdict, diffPct } = compareRows(
    row,
    reference,
    def.direction,
    def.similar_band_pct ?? 10,
  );
  const judged = verdict === "better" || verdict === "worse";
  const weak = (def.reliability ?? "normal") !== "normal";
  if (judged && (factual || weak)) return diffPct! > 0 ? "higher" : "lower";
  return verdict;
}

const ICON: Record<Relation, string> = {
  better: "▲",
  similar: "●",
  worse: "▼",
  higher: "",
  lower: "",
  not_rated: "–",
};
const TEXT: Record<Relation, string> = {
  better: "better than",
  similar: "similar to",
  worse: "worse than",
  higher: "higher than",
  lower: "lower than",
  not_rated: "not comparable with",
};

/** Icon + text so the verdict never relies on colour alone. */
export function relationIcon(r: Relation): string {
  return ICON[r];
}

/** "higher than South Oxfordshire and England" or
 * "higher than South Oxfordshire and similar to England". */
export function relationPhrase(
  items: Array<{ name: string; relation: Relation }>,
): string {
  const groups = new Map<Relation, string[]>();
  for (const { name, relation } of items)
    groups.set(relation, [...(groups.get(relation) ?? []), name]);
  return [...groups]
    .map(([r, names]) => `${TEXT[r]} ${names.join(" and ")}`)
    .join(" and ");
}
