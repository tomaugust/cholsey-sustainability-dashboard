"""Tests for cholsey_pipeline.fetch.mcs_installations (P2.7, ADR-0007).

Exercises the real, committed reference-data CSVs
(`fetch/reference_data/mcs_installations/south_oxfordshire/`) -- no
network, since this source has no live fetch (see that module's
docstring and `_provenance.json`).
"""

from __future__ import annotations

import pytest

from cholsey_pipeline.fetch.mcs_installations import (
    cumulative_by_year,
    england_timeline_file,
    load_area_uptake,
    load_parish_yearly,
    load_yearly_counts,
    load_yearly_timeline,
    parish_slug,
    parse_area_uptake_csv,
    parse_parish_monthly_csv,
    parse_yearly_timeline_csv,
)


class TestParseAreaUptakeCsv:
    def test_real_heat_pump_values(self) -> None:
        csv_text = (
            "Local Authority,MCS Certified Installations Total,"
            "% of Households with Installations,\n"
            "South Oxfordshire,1677,2.73%,\n"
        )
        record = parse_area_uptake_csv(csv_text, "heat_pump")
        assert record.technology == "heat_pump"
        assert record.area_name == "South Oxfordshire"
        assert record.installations_total == 1677
        assert record.pct_of_households == 2.73

    def test_wrong_row_count_raises(self) -> None:
        csv_text = (
            "Local Authority,MCS Certified Installations Total,"
            "% of Households with Installations,\n"
        )
        try:
            parse_area_uptake_csv(csv_text, "heat_pump")
            raise AssertionError("expected ValueError")
        except ValueError as e:
            assert "expected exactly 1" in str(e)


class TestParseYearlyTimelineCsv:
    def test_real_values_and_row_count(self) -> None:
        csv_text = (
            "Year,MCS Certified Installations Total,Percentage Change,\n2009,0,,\n2010,17,,\n"
        )
        records = parse_yearly_timeline_csv(csv_text, "heat_pump")
        assert len(records) == 2
        assert records[0].year == 2009
        assert records[0].installations_total == 0
        assert records[1].year == 2010
        assert records[1].installations_total == 17


class TestLoadRealCommittedData:
    def test_heat_pump_uptake_real_values(self) -> None:
        record = load_area_uptake("heat_pump")
        assert record.area_name == "South Oxfordshire"
        assert record.installations_total == 1677
        assert record.pct_of_households == 2.73

    def test_solar_pv_uptake_real_values(self) -> None:
        record = load_area_uptake("solar_pv")
        assert record.area_name == "South Oxfordshire"
        assert record.installations_total == 6198
        assert record.pct_of_households == 10.08

    def test_heat_pump_yearly_timeline_sums_to_cumulative_total(self) -> None:
        """The dashboard's cumulative total (installation_uptake.csv)
        should equal the sum of every year's installs
        (yearly_installation_timeline.csv) -- a real internal-consistency
        check on the committed data, not just that parsing doesn't
        crash."""
        timeline = load_yearly_timeline("heat_pump")
        uptake = load_area_uptake("heat_pump")
        assert sum(r.installations_total for r in timeline) == uptake.installations_total

    def test_solar_pv_yearly_timeline_approximately_matches_cumulative_total(self) -> None:
        """Real finding: solar PV's two chart exports (timeline and
        uptake) were captured 5 seconds apart during Tom's manual
        dashboard session and disagree by 4 installs (6,202 vs 6,198,
        ~0.06%) -- the MCS dashboard is "near-real-time" per its own
        documentation, so a new install can land between two chart
        exports in the same session. Heat pump's exports matched exactly
        (fewer installs per minute for that technology), so this isn't a
        parsing bug -- a small tolerance here reflects that real-world
        data, not a looser correctness bar."""
        timeline = load_yearly_timeline("solar_pv")
        uptake = load_area_uptake("solar_pv")
        assert sum(r.installations_total for r in timeline) == pytest.approx(
            uptake.installations_total, abs=10
        )


# --- P3.11: parish monthly files and England series ---

_GOOD = (
    "Year,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,Total\n"
    "2020,1,0,0,0,0,0,0,0,0,0,0,0,1\n"
    "2021,0,0,2,0,0,0,0,0,0,0,0,1,3\n"
    "TOTAL,1,0,2,0,0,0,0,0,0,0,0,1,4\n"
)


class TestParishMonthly:
    def test_parses_yearly_totals(self) -> None:
        assert parse_parish_monthly_csv(_GOOD) == {2020: 1, 2021: 3}

    def test_accepts_a_byte_order_mark(self) -> None:
        assert parse_parish_monthly_csv("\ufeff" + _GOOD) == {2020: 1, 2021: 3}

    def test_rejects_a_row_whose_months_do_not_add_up(self) -> None:
        with pytest.raises(ValueError, match="months sum"):
            parse_parish_monthly_csv(
                _GOOD.replace("2021,0,0,2,0,0,0,0,0,0,0,0,1,3", "2021,0,0,2,0,0,0,0,0,0,0,0,1,4")
            )

    def test_rejects_a_column_that_does_not_match_the_total_row(self) -> None:
        with pytest.raises(ValueError, match="does not add up"):
            parse_parish_monthly_csv(_GOOD.replace("TOTAL,1,0,2", "TOTAL,1,1,2"))

    def test_rejects_a_missing_total_row(self) -> None:
        with pytest.raises(ValueError, match="TOTAL row"):
            parse_parish_monthly_csv("\n".join(_GOOD.splitlines()[:-1]))

    def test_rejects_negative_counts(self) -> None:
        bad = _GOOD.replace("2020,1,0,0,0,0,0,0,0,0,0,0,0,1", "2020,-1,2,0,0,0,0,0,0,0,0,0,0,1")
        with pytest.raises(ValueError):
            parse_parish_monthly_csv(bad)

    def test_slug(self) -> None:
        assert parish_slug("Brightwell-cum-Sotwell") == "brightwell-cum-sotwell"
        assert parish_slug("Aston Tirrold") == "aston-tirrold"


class TestRealCommittedFiles:
    @pytest.mark.parametrize(
        "name",
        [
            "Aldworth",
            "Aston Tirrold",
            "Brightwell-cum-Sotwell",
            "Cholsey",
            "Crowmarsh",
            "Moulsford",
            "South Moreton",
            "South Stoke",
            "Wallingford",
        ],
    )
    @pytest.mark.parametrize("technology", ["solar_pv", "heat_pump"])
    def test_every_parish_file_loads_and_checks_out(self, technology, name) -> None:
        yearly = load_parish_yearly(technology, name)
        assert yearly and all(n >= 0 for n in yearly.values())
        assert min(yearly) >= 2009

    def test_real_totals(self) -> None:
        assert sum(load_parish_yearly("solar_pv", "Cholsey").values()) == 193
        assert sum(load_parish_yearly("heat_pump", "Cholsey").values()) == 50

    def test_england_totals_match_mcs_all_technology_total_order_of_magnitude(self) -> None:
        solar = sum(load_yearly_counts(england_timeline_file("solar_pv")).values())
        heat = sum(load_yearly_counts(england_timeline_file("heat_pump")).values())
        assert solar > 1_000_000 and 200_000 < heat < 400_000


def test_cumulative_by_year() -> None:
    assert cumulative_by_year({2010: 2, 2012: 1}, 2010, 2013) == {
        2010: 2,
        2011: 2,
        2012: 3,
        2013: 3,
    }
    assert cumulative_by_year({2008: 4, 2010: 1}, 2009, 2010) == {2009: 4, 2010: 5}
