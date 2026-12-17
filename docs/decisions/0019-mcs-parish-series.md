# 0019. Solar PV and heat pump uptake from MCS's parish data: cumulative installs over Census households, a measured series for all eleven areas

- **Status:** Accepted (technical; uses data Tom supplied and authorised for the public repository on 2026-12-17)
- **Date:** 2026-12-17
- **Deciders:** Claude Code agent with Tom (data supplied and publication authorised by Tom)
- **Related:** P3.11; ADR-0005 (denominators), ADR-0007 (MCS access; its Resolution is superseded in part), ADR-0014 (three-points rule), ADR-0011; `metrics/mcs.py`

## Context

ADR-0007 built metrics 5 and 6 from a single South Oxfordshire snapshot: Cholsey's value was the district's rate copied onto the parish (`parish_estimate`), comparators and England had no rows, and the series was one year. MCS has now supplied monthly installation counts for Cholsey and its eight comparators (solar PV and "heat pump"), and Tom exported England's yearly timelines from the public dashboard.

## Decision

1. **Value** for every area and year, 2009 to the latest: cumulative MCS-certified installations to the end of the year, divided by the area's Census 2021 households, as a percentage (`%_of_dwellings`). Parishes (nine), South Oxfordshire and England are built the same way. For the district this reproduces MCS's own published rate (10.08% and 2.73%) to two decimals, which is tested.
2. **Households** for the seven comparators come from the same OA best-fit method P1.6 used for Cholsey and Moulsford (`scripts/fetch_parish_households.py`, reference data `oa_households_all_parishes.json`); the district and England are direct nomis totals. `population_denominators.csv` now holds households for all nine parishes, the district and England. Parish figures are an approximation (an Output Area belongs wholly to one parish), most uncertain for the smallest parishes, so parish rows keep `flag=parish_estimate`; district and England are `flag=none`.
3. **Cumulative metrics get their own check.** A relative year-on-year limit cannot apply to a running total (going from one install to two is +100%), so `metrics.yaml` marks the two metrics `cumulative: true`: the yoy check skips them and a new check requires the series never to fall.
4. **Completeness exceptions removed.** The 18 `dq_exceptions.yaml` entries for missing MCS comparator and national rows are gone, since every area now has both series. With comparators present, the three-points test again requires a comparator on every chart (ADR-0014's relaxation is no longer exercised).
5. **Reference data committed as yearly totals** (aggregate counts only, no addresses or customer details): 18 parish files (`Year,Total`, built from MCS's monthly files by `scripts/mcs_parish_monthly_to_yearly.py`, which checks every monthly row and column total; the monthly files are not kept in the repository, at Tom's preference), England and South Oxfordshire yearly timelines, with receipt and cut-off dates and open questions in `_provenance.json`. Tom authorised publishing the data. (An earlier commit on the pull request branch briefly held the monthly files; the merge into `main` is a squash, so `main` history never contains them.)
6. **`build_metrics_csv.py --mcs-only`** rebuilds just these two metrics from the committed data and keeps every other committed row unchanged (verified: zero other rows differ), because the MCS data is supplied by hand and a full ~15 minute live refetch is unnecessary for it.
7. **Golden values** for Cholsey now come from the parish files: 50 / 1,782 and 193 / 1,782 (hand-calculated), replacing 2.73 and 10.08.

## Confirmed and open points

- Confirmed by Tom (2026-12-17): the heat pumps are air source only, matching the England and district series.
- South Oxfordshire was re-exported on 2026-12-17, so the district, parish and England 2026 part-year cut-offs now agree to within days (the parish files' latest installation is October 2026). MCS's own all-technology district figure (8,204 installs, 13.34%) agrees with our solar plus heat pump total over Census households.
- Still to confirm with MCS (see `_provenance.json`): how installations are assigned to a parish; whether decommissioned installations are removed; the exact extract date.

## Consequences

- Solar PV and heat pump pages, maps and charts now show nine parishes plus the district and England with a real 2009 to 2026 trend.
- Small parishes give volatile rates (Aston Tirrold solar 21.8% on 147 households; Aldworth heat pumps 13.2% on 114): flagged as estimates, and the reader-facing copy says they are least reliable for the smallest parishes.
- The denominator is fixed at Census 2021 for every year, so later years slightly overstate uptake as households grow.
