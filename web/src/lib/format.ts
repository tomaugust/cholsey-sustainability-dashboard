/** Display helpers. Units come from config/metrics.yaml verbatim, so they are
 * mapped here to reader-friendly labels; unknown units pass through. */

const UNIT_LABELS: Record<string, string> = {
  "%": "%",
  m2_per_resident: "m² per resident",
  "kWh/meter/year": "kWh per home per year",
  "%_of_dwellings": "% of homes",
};

export function formatLatestYearLabel(year: number): string {
  return `latest available: ${year}`;
}

export function formatUnit(unit: string): string {
  return UNIT_LABELS[unit] ?? unit;
}

/** Thousands separators; whole numbers above 100, else one decimal
 * (two below 10, so small uptake percentages stay legible). */
export function formatNumber(value: number): string {
  const digits = digitsFor(value);
  return new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatValue(value: number, unit: string): string {
  const label = formatUnit(unit);
  return label === "%"
    ? `${formatNumber(value)}%`
    : `${formatNumber(value)} ${label}`;
}

const FLAG_LABELS: Record<string, string> = {
  parish_estimate: "Estimate",
  suppression_fallback: "Fallback estimate",
  partial_coverage: "Partial coverage",
};

const SHORT_SUFFIX: Record<string, string> = {
  "%": "%",
  "%_of_dwellings": "%",
  m2_per_resident: " m²",
  "kWh/meter/year": " kWh",
};

/** The unit as a short suffix, for places that already say what is measured. */
export function shortSuffix(unit: string): string {
  return SHORT_SUFFIX[unit] ?? ` ${unit}`;
}

/** Decimal places formatNumber uses, so a counted number can match it. */
export function digitsFor(value: number): number {
  const abs = Math.abs(value);
  return abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
}

/** Reader-facing label for a provenance flag ("" when there is none). */
export function flagLabel(flag: string | undefined): string {
  return flag && flag !== "none" ? (FLAG_LABELS[flag] ?? flag) : "";
}

export function formatDate(iso: string): string {
  return iso.slice(0, 10);
}

/** The number and the rest of a formatted value, so the number can be animated. */
export function formatParts(
  value: number,
  unit: string,
): { num: string; suffix: string; digits: number } {
  const digits = digitsFor(value);
  const num = formatNumber(value);
  const label = formatUnit(unit);
  return { num, suffix: label === "%" ? "%" : ` ${label}`, digits };
}
