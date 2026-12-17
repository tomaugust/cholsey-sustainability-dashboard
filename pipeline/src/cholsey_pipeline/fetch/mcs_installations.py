"""Load MCS Data Dashboard reference data (development-plan.md Phase 2,
P2.7; ADR-0007, Q-011).

Unlike every other `fetch/*` module, there is no live HTTP call here.
Real investigation (ADR-0007, 2026-09-30) confirmed the public MCS Data
Dashboard has no self-service bulk/postcode download API -- only
per-chart CSV exports filtered to whatever geography the dashboard UI's
user selects. Tom manually selected South Oxfordshire (the district
Cholsey sits in) and downloaded each chart's export; those CSVs are
committed as reference data (`fetch/reference_data/mcs_installations/`,
see that directory's `_provenance.json`), the same "small, hand-verified,
not re-fetchable via a simple API" pattern `geography/reference_data/`
already established for the OA lookups.

This module's job is parsing those committed CSVs into typed records --
tested against real, committed data, no network involved.
"""

from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

Technology = Literal["heat_pump", "solar_pv"]

REFERENCE_DATA_DIR = Path(__file__).resolve().parent / "reference_data" / "mcs_installations"


@dataclass(frozen=True)
class YearlyTimelineRecord:
    """One year's MCS-certified installation count for an area/technology."""

    technology: Technology
    year: int
    installations_total: int


def _tech_dir(technology: Technology) -> Path:
    return REFERENCE_DATA_DIR / "south_oxfordshire" / technology


def parse_all_technology_uptake_csv(csv_text: str) -> tuple[str, int, float]:
    """Parse a dashboard 'uptake map' export (one area, all technologies
    combined): returns (area name, installations total, MCS's own % of
    households). Used only as a cross-check of our own series."""
    rows = list(csv.DictReader(csv_text.lstrip("\ufeff").splitlines()))
    if len(rows) != 1:
        raise ValueError(f"expected exactly 1 area row, got {len(rows)}")
    row = rows[0]
    area = (row.get("Local Authority") or row.get("Country") or "").strip()
    pct = float(row["% of Households with Installations"].strip().rstrip("%"))
    return area, int(row["MCS Certified Installations Total"]), pct


def parse_yearly_timeline_csv(csv_text: str, technology: Technology) -> list[YearlyTimelineRecord]:
    """Parse a `yearly_installation_timeline.csv` (Year, MCS Certified
    Installations Total, Percentage Change) into one record per year."""
    reader = csv.DictReader(csv_text.splitlines())
    return [
        YearlyTimelineRecord(
            technology=technology,
            year=int(row["Year"]),
            installations_total=int(row["MCS Certified Installations Total"]),
        )
        for row in reader
        if row["Year"]
    ]


def load_yearly_timeline(technology: Technology) -> list[YearlyTimelineRecord]:
    """Load South Oxfordshire's committed yearly MCS installation timeline
    for `technology`."""
    path = _tech_dir(technology) / "yearly_installation_timeline.csv"
    return parse_yearly_timeline_csv(path.read_text(encoding="utf-8"), technology)


# --- Parish and England series (P3.11, ADR-0019) ---
#
# Parish files were supplied by MCS directly under a data sharing agreement
# (monthly counts per parish and technology); only the yearly totals are
# committed (scripts/mcs_parish_monthly_to_yearly.py). England and South
# Oxfordshire yearly timelines were exported by Tom from the public MCS Data
# Dashboard. All are aggregate counts: no addresses or customer details.

MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

TECHNOLOGIES: tuple[Technology, ...] = ("solar_pv", "heat_pump")


def parish_slug(name: str) -> str:
    """File stem for a parish name, e.g. 'Brightwell-cum-Sotwell' ->
    'brightwell-cum-sotwell', 'Aston Tirrold' -> 'aston-tirrold'."""
    return name.strip().lower().replace(" ", "-")


def parish_file(technology: Technology, parish_name: str) -> Path:
    return REFERENCE_DATA_DIR / "parishes" / technology / f"{parish_slug(parish_name)}.csv"


def england_timeline_file(technology: Technology) -> Path:
    return REFERENCE_DATA_DIR / "england" / technology / "yearly_installation_timeline.csv"


def district_timeline_file(technology: Technology) -> Path:
    return _tech_dir(technology) / "yearly_installation_timeline.csv"


def parse_parish_monthly_csv(csv_text: str) -> dict[int, int]:
    """Parse one parish's monthly installation file (columns Year, Jan..Dec,
    Total, with a final TOTAL row) into `{year: installations}`.

    Years with no installations are simply absent from MCS's file. Every
    row total and every column total in the file is checked, so a truncated
    or edited file fails loudly instead of yielding quietly wrong counts."""
    rows = list(csv.DictReader(csv_text.lstrip("\ufeff").splitlines()))
    year_rows = [r for r in rows if r["Year"].strip().upper() != "TOTAL"]
    total_rows = [r for r in rows if r["Year"].strip().upper() == "TOTAL"]
    if len(total_rows) != 1:
        raise ValueError(f"expected exactly one TOTAL row, got {len(total_rows)}")
    yearly: dict[int, int] = {}
    for r in year_rows:
        year = int(r["Year"])
        counts = [int(r[m]) for m in MONTHS]
        if min(counts) < 0:
            raise ValueError(f"negative monthly count in {year}")
        if sum(counts) != int(r["Total"]):
            raise ValueError(f"{year}: months sum to {sum(counts)}, file says {r['Total']}")
        if year in yearly:
            raise ValueError(f"duplicate year {year}")
        yearly[year] = int(r["Total"])
    for col in (*MONTHS, "Total"):
        if sum(int(r[col]) for r in year_rows) != int(total_rows[0][col]):
            raise ValueError(f"column {col} does not add up to the TOTAL row")
    return yearly


def parse_parish_yearly_csv(csv_text: str) -> dict[int, int]:
    """Parse a committed parish yearly file (`Year,Total`) into `{year: installations}`."""
    out: dict[int, int] = {}
    for row in csv.DictReader(csv_text.lstrip("\ufeff").splitlines()):
        year, total = int(row["Year"]), int(row["Total"])
        if year in out:
            raise ValueError(f"duplicate year {year}")
        if total < 0:
            raise ValueError(f"negative count in {year}")
        out[year] = total
    return out


def load_parish_yearly(technology: Technology, parish_name: str) -> dict[int, int]:
    """A parish's installations per year (absent year = none recorded)."""
    path = parish_file(technology, parish_name)
    return parse_parish_yearly_csv(path.read_text(encoding="utf-8"))


def load_yearly_counts(path: Path) -> dict[int, int]:
    """`{year: installations}` from a dashboard 'yearly timeline' CSV
    (district or England)."""
    records = parse_yearly_timeline_csv(path.read_text(encoding="utf-8"), "solar_pv")
    return {r.year: r.installations_total for r in records}


def cumulative_by_year(yearly: dict[int, int], first_year: int, last_year: int) -> dict[int, int]:
    """Running total of installations at the end of each year from
    `first_year` to `last_year`. Installations before `first_year` are
    counted, so the series always starts from the true cumulative figure."""
    running = sum(n for y, n in yearly.items() if y < first_year)
    out: dict[int, int] = {}
    for year in range(first_year, last_year + 1):
        running += yearly.get(year, 0)
        out[year] = running
    return out
