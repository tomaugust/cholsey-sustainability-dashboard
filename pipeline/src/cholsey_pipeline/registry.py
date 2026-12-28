"""Load and validate the project's YAML config registries.

config/sources.yaml, config/geography.yaml and config/metrics.yaml (see
development-plan.md §2.2 and §0.4) are the single source of truth for what
datasets, areas and metrics the pipeline knows about. This module loads them
into plain dict/list structures and checks the invariants the later phases
rely on, so a malformed entry fails fast and loudly (development-plan.md §1,
principle 4) rather than surfacing as a confusing failure deep in the
pipeline.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

# Repo root is three levels up from this file: pipeline/src/cholsey_pipeline/registry.py
REPO_ROOT = Path(__file__).resolve().parents[3]
CONFIG_DIR = REPO_ROOT / "config"


class RegistryError(ValueError):
    """Raised when a config file is missing a required field or is inconsistent."""


def _load_yaml(path: Path) -> Any:
    if not path.exists():
        raise RegistryError(f"Config file not found: {path}")
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def on_site(entry: dict) -> bool:
    """Whether a metric is shown on the site: not a stretch metric (no data
    yet) and not parked (kept but not shown, ADR-0021)."""
    return not entry.get("stretch") and not entry.get("parked")


def load_metrics(config_dir: Path = CONFIG_DIR) -> dict[str, dict]:
    """Load config/metrics.yaml and validate each entry has the required fields.

    Returns a dict keyed by metric_id. Required fields per metric, per
    development-plan.md §2.3/§3: label, unit, direction. Optional but
    recommended: valid_range, max_yoy_change_pct, similar_band_pct, spec_ref.
    """
    data = _load_yaml(config_dir / "metrics.yaml") or {}
    metrics = data.get("metrics", {})
    if not metrics:
        raise RegistryError("metrics.yaml has no 'metrics' entries")

    required_fields = ("label", "unit", "direction")
    valid_directions = {"higher_is_better", "lower_is_better", "neutral"}
    valid_reliability = {"normal", "undercount", "ward_level"}
    valid_plain_rules = {"change_since_first", "one_in_n", "percent", "m2_each"}

    for metric_id, entry in metrics.items():
        if not isinstance(entry, dict):
            raise RegistryError(f"metric '{metric_id}': entry must be a mapping")
        missing = [f for f in required_fields if f not in entry]
        if missing:
            raise RegistryError(f"metric '{metric_id}': missing required field(s) {missing}")
        if entry["direction"] not in valid_directions:
            raise RegistryError(
                f"metric '{metric_id}': direction '{entry['direction']}' is not "
                f"one of {sorted(valid_directions)}"
            )
        if entry.get("reliability", "normal") not in valid_reliability:
            raise RegistryError(
                f"metric '{metric_id}': reliability '{entry['reliability']}' is not "
                f"one of {sorted(valid_reliability)}"
            )
        if "plain" in entry:
            plain = entry["plain"]
            if (
                not isinstance(plain, dict)
                or plain.get("rule") not in valid_plain_rules
                or not plain.get("noun")
            ):
                raise RegistryError(
                    f"metric '{metric_id}': plain needs a noun and a rule from "
                    f"{sorted(valid_plain_rules)}"
                )
    return metrics


def load_tile_groups(config_dir: Path = CONFIG_DIR) -> dict[str, dict]:
    """Load the `tile_groups` section of config/metrics.yaml: which
    metric_ids render together as one home-page tile / detail page.
    Every listed metric must be a real metric_id."""
    data = _load_yaml(config_dir / "metrics.yaml") or {}
    groups = data.get("tile_groups", {}) or {}
    metrics = data.get("metrics", {}) or {}
    for group_id, entry in groups.items():
        if not isinstance(entry, dict) or "label" not in entry or not entry.get("metrics"):
            raise RegistryError(f"tile_group '{group_id}': needs a label and a metrics list")
        unknown = [m for m in entry["metrics"] if m not in metrics]
        if unknown:
            raise RegistryError(f"tile_group '{group_id}': unknown metric(s) {unknown}")
        hidden = [m for m in entry["metrics"] if not on_site(metrics[m])]
        if hidden:
            raise RegistryError(
                f"tile_group '{group_id}': stretch or parked metric(s) {hidden} not allowed"
            )
    return groups


def load_stories(config_dir: Path = CONFIG_DIR) -> dict[str, dict]:
    """Load the `stories` section of config/metrics.yaml: the home page's
    messages (ADR-0020). Each needs a list of metrics shown on the site that
    have the plain-language fields, and a `map_metric` from that list."""
    data = _load_yaml(config_dir / "metrics.yaml") or {}
    stories = data.get("stories", {}) or {}
    metrics = data.get("metrics", {}) or {}
    for story_id, entry in stories.items():
        if not isinstance(entry, dict) or not entry.get("metrics"):
            raise RegistryError(f"story '{story_id}': needs a metrics list")
        for m in entry["metrics"]:
            if m not in metrics or not on_site(metrics[m]):
                raise RegistryError(f"story '{story_id}': unknown, stretch or parked metric '{m}'")
            missing = [f for f in ("short_label", "measure", "plain") if f not in metrics[m]]
            if missing:
                raise RegistryError(f"story '{story_id}': metric '{m}' is missing {missing}")
        if entry.get("map_metric") not in entry["metrics"]:
            raise RegistryError(f"story '{story_id}': map_metric must be one of its metrics")
    return stories


def load_geography(config_dir: Path = CONFIG_DIR) -> dict[str, dict]:
    """Load config/geography.yaml and validate each area has the required fields.

    Returns a dict keyed by area_code (GSS code). Required fields per
    development-plan.md §2.3: name, role (subject/comparator/district/national).
    """
    data = _load_yaml(config_dir / "geography.yaml") or {}
    areas = data.get("areas", {})
    if not areas:
        raise RegistryError("geography.yaml has no 'areas' entries")

    required_fields = ("name", "role")
    valid_roles = {"subject", "comparator", "district", "national"}

    for area_code, entry in areas.items():
        if not isinstance(entry, dict):
            raise RegistryError(f"area '{area_code}': entry must be a mapping")
        missing = [f for f in required_fields if f not in entry]
        if missing:
            raise RegistryError(f"area '{area_code}': missing required field(s) {missing}")
        if entry["role"] not in valid_roles:
            raise RegistryError(
                f"area '{area_code}': role '{entry['role']}' is not one of {sorted(valid_roles)}"
            )
    return areas


FETCH_INFO_FIELDS = ("download_url", "download_urls", "discovery_rule")
"""At least one of these must be present on every source (P2.1,
development-plan.md Phase 2): a real direct URL, a mapping of several real
URLs, or a discovery_rule explaining how a fetcher finds the real one --
never a guessed URL (CLAUDE.md's traceability rule)."""


def load_sources(config_dir: Path = CONFIG_DIR) -> dict[str, dict]:
    """Load config/sources.yaml and validate each source has the required fields.

    Returns a dict keyed by source_id. Required fields per
    development-plan.md §2.3/§4 traceability requirements: name, publisher,
    licence, attribution_text. P2.1 additionally requires `parser` (the
    format/parser this source needs) and at least one of
    FETCH_INFO_FIELDS -- a source that's still `TBD` records that
    explicitly in `parser`/`discovery_rule` rather than omitting the field,
    so "not yet decided" and "forgot to fill in" are never confused.
    """
    data = _load_yaml(config_dir / "sources.yaml") or {}
    sources = data.get("sources", {})
    if not sources:
        raise RegistryError("sources.yaml has no 'sources' entries")

    required_fields = ("name", "publisher", "licence", "attribution_text", "parser")

    for source_id, entry in sources.items():
        if not isinstance(entry, dict):
            raise RegistryError(f"source '{source_id}': entry must be a mapping")
        missing = [f for f in required_fields if f not in entry]
        if missing:
            raise RegistryError(f"source '{source_id}': missing required field(s) {missing}")
        if not entry["licence"]:
            raise RegistryError(f"source '{source_id}': licence must not be empty")
        if not entry["attribution_text"]:
            raise RegistryError(f"source '{source_id}': attribution_text must not be empty")
        if not entry["parser"]:
            raise RegistryError(f"source '{source_id}': parser must not be empty")
        if not any(f in entry for f in FETCH_INFO_FIELDS):
            raise RegistryError(
                f"source '{source_id}': must have at least one of {FETCH_INFO_FIELDS}"
            )
    return sources
