"""Tests for cholsey_pipeline.metrics.mcs (P3.5, rebuilt in P3.11, ADR-0019).

Uses the real committed MCS reference data (Cholsey's parish files supplied
by MCS, the South Oxfordshire and England dashboard exports) and the real
Census 2021 household counts committed in oa_households_all_parishes.json.
"""

from __future__ import annotations

import json

import pytest

from cholsey_pipeline.fetch.mcs_installations import (
    district_timeline_file,
    england_timeline_file,
    load_parish_yearly,
    load_yearly_counts,
)
from cholsey_pipeline.metrics.mcs import compute_uptake_series
from cholsey_pipeline.registry import REPO_ROOT

HOUSEHOLDS = json.loads(
    (
        REPO_ROOT
        / "pipeline/src/cholsey_pipeline/geography/reference_data/oa_households_all_parishes.json"
    ).read_text(encoding="utf-8")
)


def _series(technology, name, code, role, yearly, households, last_year=2026):
    return compute_uptake_series(
        technology=technology,
        area_code=code,
        area_name=name,
        area_role=role,
        yearly_installations=yearly,
        households=households,
        first_year=2009,
        last_year=last_year,
        geography_used="test geography",
        flag="none",
        flag_note="",
        last_year_cutoff="to 2026-12-17",
    )


class TestComputeUptakeSeries:
    def test_cholsey_solar_matches_hand_computation(self) -> None:
        yearly = load_parish_yearly("solar_pv", "Cholsey")
        rows = _series("solar_pv", "Cholsey", "E04012474", "subject", yearly, 1782)
        by_year = {r.year: r for r in rows}
        assert by_year[2026].cumulative_installations == 193
        assert by_year[2026].value == pytest.approx(193 / 1782 * 100)
        # 2009: 2 installs, 2010: 4 more
        assert by_year[2009].cumulative_installations == 2
        assert by_year[2010].cumulative_installations == 6
        assert [r.year for r in rows] == list(range(2009, 2027))

    def test_years_with_no_installs_carry_the_running_total(self) -> None:
        rows = _series("heat_pump", "X", "E1", "comparator", {2011: 1, 2013: 1}, 100)
        by_year = {r.year: r.cumulative_installations for r in rows}
        assert by_year[2010] == 0 and by_year[2011] == 1 and by_year[2012] == 1
        assert by_year[2013] == 2

    def test_series_never_decreases(self) -> None:
        rows = _series("solar_pv", "X", "E1", "comparator", {2012: 3, 2020: 9}, 500)
        values = [r.value for r in rows]
        assert values == sorted(values)

    def test_only_the_last_year_is_marked_part_year(self) -> None:
        rows = _series("solar_pv", "X", "E1", "comparator", {2012: 3}, 500)
        assert "part year" in rows[-1].geography_used
        assert all("part year" not in r.geography_used for r in rows[:-1])

    def test_rejects_non_positive_households(self) -> None:
        with pytest.raises(ValueError, match="households"):
            _series("solar_pv", "X", "E1", "comparator", {2012: 3}, 0)

    def test_installations_before_the_first_year_are_not_lost(self) -> None:
        rows = compute_uptake_series(
            technology="solar_pv",
            area_code="E1",
            area_name="X",
            area_role="comparator",
            yearly_installations={2008: 5, 2010: 1},
            households=100,
            first_year=2009,
            last_year=2010,
            geography_used="g",
            flag="none",
            flag_note="",
            last_year_cutoff="c",
        )
        assert [r.cumulative_installations for r in rows] == [5, 6]


class TestRealSeriesAgree:
    def test_district_solar_plus_heat_pump_agrees_with_mcs_own_combined_rate(self) -> None:
        # MCS's own export for South Oxfordshire (taken at the same time as the
        # yearly timelines) gives all-technology installations and a rate:
        # 8,204 and 13.34% of households. Our two series are solar PV and air
        # source heat pumps, the only technologies it covers, so their sum over
        # Census 2021 households must agree (a handful of installs can land
        # between MCS's own two exports, so allow a small drift).
        hh = HOUSEHOLDS["district"]["households"]
        total = sum(
            load_yearly_counts(district_timeline_file(t)).get(y, 0)
            for t in ("solar_pv", "heat_pump")
            for y in range(2009, 2027)
        )
        mcs_total, mcs_rate = 8204, 13.34
        assert abs(total - mcs_total) <= 15
        assert total / hh * 100 == pytest.approx(mcs_rate, abs=0.05)

    def test_england_solar_plus_heat_pump_agrees_with_mcs_own_total(self) -> None:
        total = sum(
            sum(load_yearly_counts(england_timeline_file(t)).values())
            for t in ("solar_pv", "heat_pump")
        )
        assert abs(total - 2_009_912) / 2_009_912 < 0.001

    def test_england_totals_are_in_a_plausible_range(self) -> None:
        hh = HOUSEHOLDS["england"]["households"]
        yearly = load_yearly_counts(england_timeline_file("solar_pv"))
        rows = _series("solar_pv", "England", "E92000001", "national", yearly, hh)
        assert 4 < rows[-1].value < 12  # percent of households

    def test_parishes_in_south_oxfordshire_never_exceed_the_district_in_any_year(self) -> None:
        names = [
            "Cholsey",
            "Wallingford",
            "Moulsford",
            "South Stoke",
            "Brightwell-cum-Sotwell",
            "Aston Tirrold",
            "Crowmarsh",
            "South Moreton",
        ]  # Aldworth is in West Berkshire, outside the district
        for technology in ("solar_pv", "heat_pump"):
            district = load_yearly_counts(district_timeline_file(technology))
            for year in range(2009, 2027):
                total = sum(load_parish_yearly(technology, n).get(year, 0) for n in names)
                assert total <= district.get(year, 0), (technology, year)
