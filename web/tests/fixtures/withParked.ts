import { dataset, type Dataset } from "../../src/lib/data";
import type { MetricConfig, MetricRow, Source } from "../../src/lib/types";
import parked from "./green-infrastructure.json";

/** The site's data with the parked green measures put back (ADR-0021). They
 * are the only weaker-data measures so far, so they keep that code tested. */
export function withParked(): Dataset {
  const ds = structuredClone(dataset);
  Object.assign(
    ds.metrics,
    parked.metrics as unknown as Record<string, MetricRow[]>,
  );
  Object.assign(
    ds.sources,
    parked.sources as unknown as Record<string, Source>,
  );
  Object.assign(
    ds.config.metrics,
    parked.config as unknown as MetricConfig["metrics"],
  );
  ds.config.stories.push(parked.story);
  return structuredClone(ds);
}
