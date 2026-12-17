"""Metrics 5 and 6: solar PV and heat pump uptake (development-plan.md
Phase 3, P3.5; rebuilt in P3.11 on real parish data, ADR-0019).

Uptake for an area and year is the cumulative number of MCS-certified
installations to the end of that year divided by the area's Census 2021
household count, as a percentage ("% of dwellings"). It is built the same
way for all eleven areas:

- the nine parishes (Cholsey and its eight comparators) from the monthly
  parish files MCS supplied directly (ADR-0019), over the households of the
  Output Areas that best fit each parish (ADR-0005; an approximation, so
  parish rows carry `flag=parish_estimate`);
- South Oxfordshire from the district's yearly timeline exported from the
  public MCS Data Dashboard (ADR-0007), over its Census 2021 household count;
- England from the dashboard's England yearly timelines, over England's
  Census 2021 household count.

This replaces the earlier approach (ADR-0007), where Cholsey's value was the
district rate copied onto the parish and comparators had no value. The
estimate was close (10.1% vs 10.8% solar, 2.7% vs 2.8% heat pumps for
Cholsey) but the parish values are now measured, not assumed.

Caveats carried in every row's provenance: the denominator is fixed at
Census 2021 households for all years (so later years slightly overstate
uptake as households grow), MCS counts certified installations not
households (a household can have several), and the latest year is a part
year (installations to the date of the extract).

No installed capacity (kWp) exists in any of these exports.
"""

from __future__ import annotations

from dataclasses import dataclass

from cholsey_pipeline.fetch.mcs_installations import Technology, cumulative_by_year

CHOLSEY_PARISH_CODE = "E04012474"
CHOLSEY_PARISH_NAME = "Cholsey"
SOUTH_OXFORDSHIRE_CODE = "E07000179"
ENGLAND_CODE = "E92000001"

METRIC_ID_BY_TECHNOLOGY: dict[Technology, str] = {"heat_pump": "heat_pump", "solar_pv": "solar_pv"}
UNIT = "%_of_dwellings"

TECHNOLOGY_NOTE: dict[Technology, str] = {
    "solar_pv": "solar PV",
    "heat_pump": "air source heat pump",
}


@dataclass(frozen=True)
class UptakeSeriesRow:
    """One area-year row of cumulative MCS uptake, shaped for `export.build_metrics_row`."""

    area_code: str
    area_name: str
    area_role: str
    metric_id: str
    year: int
    value: float
    unit: str
    geography_used: str
    method: str
    flag: str
    flag_note: str
    cumulative_installations: int


def compute_uptake_series(
    *,
    technology: Technology,
    area_code: str,
    area_name: str,
    area_role: str,
    yearly_installations: dict[int, int],
    households: int,
    first_year: int,
    last_year: int,
    geography_used: str,
    flag: str,
    flag_note: str,
    last_year_cutoff: str,
) -> list[UptakeSeriesRow]:
    """Cumulative-installations-per-household rows for `first_year`..`last_year`.

    `last_year_cutoff` (e.g. "to 2026-12-17") is appended to the final
    year's `geography_used`, since that year is a part year. Pure function."""
    if households <= 0:
        raise ValueError(f"{area_name}: households must be positive, got {households}")
    cumulative = cumulative_by_year(yearly_installations, first_year, last_year)
    rows: list[UptakeSeriesRow] = []
    for year, installs in cumulative.items():
        where = geography_used
        if year == last_year:
            where = f"{geography_used}; {last_year} is a part year ({last_year_cutoff})"
        rows.append(
            UptakeSeriesRow(
                area_code=area_code,
                area_name=area_name,
                area_role=area_role,
                metric_id=METRIC_ID_BY_TECHNOLOGY[technology],
                year=year,
                value=installs / households * 100,
                unit=UNIT,
                geography_used=where,
                method="direct",
                flag=flag,
                flag_note=flag_note,
                cumulative_installations=installs,
            )
        )
    return rows
