"""Contract tests for the baked 3D map assets (Phase 9, P9.2): the committed
files in web/src/data/map/ are internally consistent and agree with the
site's own area registry."""

from __future__ import annotations

import hashlib
import json

from cholsey_pipeline.metrics.greenspace import ACCESSIBLE_FUNCTION_TYPES
from cholsey_pipeline.registry import REPO_ROOT, load_geography, load_metrics, load_sources

MAP = REPO_ROOT / "web" / "src" / "data" / "map"


def _json(name: str):
    return json.loads((MAP / name).read_text(encoding="utf-8"))


def test_files_match_their_recorded_hashes():
    meta = _json("meta.json")
    keys = {k for k, v in meta.items() if isinstance(v, dict) and "sha256" in v}
    assert {"terrain", "imagery", "parishes"} <= keys
    for key in keys:
        data = (MAP / meta[key]["file"]).read_bytes()
        assert hashlib.sha256(data).hexdigest() == meta[key]["sha256"], key


def test_terrain_size_matches_grid():
    t = _json("meta.json")["terrain"]
    assert (MAP / t["file"]).stat().st_size == t["cols"] * t["rows"]
    assert t["min_m"] < t["max_m"]


def test_parish_polygons_cover_every_subject_and_comparator_in_areas_json():
    expected = {
        code: a["name"]
        for code, a in load_geography().items()
        if a["role"] in ("subject", "comparator")
    }
    got = {f["area_code"]: f["name"] for f in _json("parishes.json")["features"]}
    assert got == expected


def test_greenspace_layer_is_baked_only_when_the_metric_is_on_the_site():
    meta = _json("meta.json")
    credited = any(s["name"] == "OS Open Greenspace" for s in meta["sources"])
    shown = not load_metrics()["greenspace"].get("parked")
    assert (MAP / "greenspace.json").exists() == ("greenspace" in meta) == credited == shown
    if not shown:
        return  # parked (ADR-0021)
    allowed = set(meta["greenspace"]["functions"])
    assert allowed == set(ACCESSIBLE_FUNCTION_TYPES)  # same set the metric uses (ADR-0008)
    sites = _json("greenspace.json")["features"]
    assert sites and all(s["function"] in allowed for s in sites)
    assert "Allotments Or Community Growing Spaces" not in allowed


def test_boundary_credit_is_the_registry_text():
    """The parish outlines are always drawn, so their OS and ONS credit must
    not depend on any metric being on the site."""
    text = load_sources()["ons_boundaries_parish_bfc"]["attribution_text"]
    assert "OS data" in text
    assert text in [s["attribution"] for s in _json("meta.json")["sources"]]


def test_every_source_carries_attribution_and_licence():
    for s in _json("meta.json")["sources"]:
        assert s["attribution"] and s["licence"] and s["url"].startswith("https://")
