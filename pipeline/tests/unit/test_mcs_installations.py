"""Tests for cholsey_pipeline.fetch.mcs_installations (P2.7, ADR-0007).

Exercises the real, committed reference-data CSVs
(`fetch/reference_data/mcs_installations/south_oxfordshire/`) -- no
network, since this source has no live fetch (see that module's
docstring and `_provenance.json`).
"""

from __future__ import annotations

import pytest

from cholsey_pipeline.fetch.mcs_installations import (
    REFERENCE_DATA_DIR,
    cumulative_by_year,
    england_timeline_file,
    load_parish_yearly,
    load_yearly_counts,
    load_yearly_timeline,
    parish_slug,
    parse_all_technology_uptake_csv,
    parse_parish_monthly_csv,
    parse_parish_yearly_csv,
    parse_yearly_timeline_csv,
)


class TestParseAllTechnologyUptakeCsv:
    def test_real_south_oxfordshire_export(self) -> None:
        text = (
            "Local Authority,MCS Certified Installations Total,"
            "% of Households with Installations,\n"
            "South Oxfordshire,8204,13.34%,\n"
        )
        assert parse_all_technology_uptake_csv(text) == ("South Oxfordshire", 8204, 13.34)

    def test_england_export_uses_a_country_column(self) -> None:
        text = (
            "Country,MCS Certified Installations Total,% of Households with Installations,\n"
            "England,2009912,8.32%,\n"
        )
        assert parse_all_technology_uptake_csv(text) == ("England", 2009912, 8.32)

    def test_wrong_row_count_raises(self) -> None:
        text = (
            "Local Authority,MCS Certified Installations Total,"
            "% of Households with Installations,\n"
            "A,1,1%,\nB,2,2%,\n"
        )
        with pytest.raises(ValueError, match="exactly 1"):
            parse_all_technology_uptake_csv(text)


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
    def test_district_yearly_timelines_add_up_to_mcs_combined_total(self) -> None:
        """MCS's all-technology district total (8,204) should equal solar PV
        plus air source heat pump installs summed over every year. The two
        exports were taken seconds apart on a near-real-time dashboard, so a
        few installs can land in between (here 9): hence a small tolerance."""
        total = sum(
            sum(r.installations_total for r in load_yearly_timeline(t))
            for t in ("solar_pv", "heat_pump")
        )
        path = REFERENCE_DATA_DIR / "south_oxfordshire" / "installation_uptake_all_technologies.csv"
        _, mcs_total, _ = parse_all_technology_uptake_csv(path.read_text(encoding="utf-8"))
        assert total == pytest.approx(mcs_total, abs=15)

    def test_yearly_timelines_cover_2009_to_2026(self) -> None:
        for technology in ("solar_pv", "heat_pump"):
            years = [r.year for r in load_yearly_timeline(technology)]
            assert years == list(range(2009, 2027))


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


class TestParishYearly:
    def test_parses_year_total_pairs(self) -> None:
        assert parse_parish_yearly_csv("Year,Total\n2020,1\n2021,3\n") == {2020: 1, 2021: 3}

    def test_rejects_duplicates_and_negatives(self) -> None:
        with pytest.raises(ValueError, match="duplicate"):
            parse_parish_yearly_csv("Year,Total\n2020,1\n2020,2\n")
        with pytest.raises(ValueError, match="negative"):
            parse_parish_yearly_csv("Year,Total\n2020,-1\n")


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
