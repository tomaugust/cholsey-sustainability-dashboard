# 0021. Focus the site on energy and park tree cover and green space (deviates from spec §3)

- **Status:** Accepted by Tom (2026-12-28).
- **Date:** 2026-12-28
- **Deciders:** Project lead; Claude Code agent (detail)
- **Related:** Phase 11; spec §3 metrics 1 and 2; ADR-0006, ADR-0008, ADR-0020

## Context

Tom asked whether the tree and green space figures were reliable for Cholsey. The tree figure describes a ward four times the size of the parish. The green space figure rests on six sites and misses how people use the countryside. The [record](../parked/green-infrastructure/README.md) has the detail.

## Options considered

1. **Keep both with caveats**: covers the spec, but the headline still overclaims.
2. **Replace the data first**: best for trees, but untested, and leaves weak figures up meanwhile.
3. **Remove both and keep the work**: honest now, reversible later.

## Decision

Option 3, in Tom's words: remove both, make it "all about renewable energy", and keep a record in case we come back to it.

1. A metric can be `parked: true` in `config/metrics.yaml`. Its data, code and tests stay; none of it is published to the site.
2. The home page leads with solar panels and heat pumps, then energy used at home. Electricity and gas use stay because they are the demand that renewables have to meet.
3. The site's name does not change.

## Consequences

- The site covers four of the spec's six core metrics. The specification is not edited; this ADR records the deviation.
- A full data refresh no longer needs the slow England-wide green space fetch.
- The two metrics' pages are gone. The site is unshared, so no redirects are needed.
- To revisit: follow the steps in the record.
