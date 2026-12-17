# 2026-12-17 — MCS parish and England data into metrics 5 and 6 (P3.11)

- **Phase / tasks:** P3.11 (follow-up to Phase 3's P3.5), ADR-0019
- **Branch / PR:** `p3-11-mcs-parish-data` → `main`
- **Agent / person:** Claude Code agent, live session with Tom

## Done

- Tom supplied MCS's parish files (18 CSVs: monthly solar PV and heat pump counts for Cholsey and the 8 comparators) and England's yearly timelines, and authorised committing them. Checked: every row/column total adds up; for every year the 8 South Oxfordshire parishes never exceed the district; Cholsey 193 solar and 50 heat pump installs.
- Households: `scripts/fetch_parish_households.py` fetched the OA best fit for the 7 remaining parishes and Census 2021 households (nomis), plus district (61,497) and England (23,436,085). `population_denominators.csv` regenerated (22 rows). Persons per household 2.3 to 2.9 for every parish: plausible.
- `fetch/mcs_installations.py` (parish and England loaders with strict file checks), `metrics/mcs.py` rewritten (cumulative installs over households per year), `build_metrics_csv.py` (`_build_mcs_rows`, new `--mcs-only` mode), `validate_cumulative_non_decreasing`, `metrics.yaml` `cumulative: true`, 18 completeness exceptions removed, sources/provenance updated.
- `metrics.csv` 317 -> 709 rows via `--mcs-only`; zero non-MCS rows changed (checked by diff). Cholsey now 10.83% solar and 2.81% heat pumps (was the district rate: 10.08% and 2.73%).
- Content: solar PV and heat pump explainers and the methodology section rewritten (draft, in the review pack); golden values updated with hand calculations; web tests and e2e updated (all nine parishes have values, three-points rule needs a comparator everywhere again).
- Verification: pipeline pytest 366 passed, ruff clean; Vitest 57; Playwright 71 (axe incl. 3D, provenance gate, 360 px etc.); lint and `astro check` clean.

## Notes

- Aldworth (West Berkshire) is outside the district, so it is left out of the district-sum check.
- Parish heat pump rates are volatile for tiny parishes (Aldworth 15 installs on 114 households). Flagged and caveated.
- ADR-0007's Resolution is superseded in part; ADR-0014's relaxation is no longer exercised.

## Not done / carried over

- Q-017: confirmations from MCS, public monthly files, district re-export.
- The data sharing agreement's terms are not yet recorded in `_provenance.json`.

## CI findings

- The Playwright job failed to install browser dependencies on the new `ubuntu-latest` image; the job is now pinned to `ubuntu-24.04`.
- One map test then failed in CI: page scrolling over the 3D map did not happen within half a second. Cause: the map had a non-passive wheel listener, which makes the browser wait for the busy main thread before scrolling (real jank risk on slow devices, not just a test issue). The wheel handler is removed: plain scrolling is never blocked, and zoom is by pinch, the + and - keys, or new on-map zoom buttons.
