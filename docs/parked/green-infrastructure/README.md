# Parked: tree cover and green space

Taken off the site on 2026-12-28 so that it is all about renewable energy and home energy use ([ADR-0021](../../decisions/0021-focus-on-energy.md)). Nothing was thrown away. This page says why, what is kept, and how to bring it back.

## Why they were parked

**Tree cover (metric 1) was not a Cholsey figure.** It came from Forest Research's ward survey.
- The 10.4% is for the whole ward, about 6,650 hectares. The parish is about 1,590 hectares, so about three quarters of the land surveyed is outside it.
- It comes from 500 sample points, with a standard error of 1.37 points: roughly 8% to 13% for the ward. Only about 120 of the points would fall in the parish.
- It was surveyed once, in 2021, so there is no trend.
- Aston Tirrold, Brightwell-cum-Sotwell, Moulsford and South Moreton share the same ward figure. Aldworth has none.

**Green space (metric 2) was accurate but narrow.** It came from OS Open Greenspace.
- Cholsey's 19.6 m² per resident rests on six sites totalling 8.9 hectares. One playing field is 77% of that; without it the figure would be under 5 m².
- It leaves out footpaths, the riverside, open country, churchyards and allotments.
- It is divided by population, so small villages with one field score well, and it cannot show whether the public may use a site.
- The page said the true figure was probably higher because common land is missing. Nobody checked whether Cholsey has any.

## Last published figures

| Area | Tree cover (2021) | Green space, m² per resident (2021) |
| --- | --- | --- |
| Cholsey | ~10.4% (ward) | ~19.6 |
| South Oxfordshire | 19.0% | ~43.5 |
| England | ~14.4% (2020) | ~32.9 |

Every parish's rows, with full provenance, are still in `data/processed/metrics.csv`.

## What is kept, and where

| What | Where |
| --- | --- |
| Data rows and sources | `data/processed/metrics.csv`, `config/sources.yaml` |
| Metric definitions (`parked: true`) | `config/metrics.yaml` |
| Fetchers, calculations and their tests | `pipeline/src/cholsey_pipeline/fetch/{forest_research_canopy,os_open_greenspace}.py`, `metrics/{canopy,greenspace}.py` |
| Page text and actions (still draft) | [canopy.md](canopy.md), [greenspace.md](greenspace.md) |
| Wording for weaker data, "same ward" map labels | `web/src/lib/story.ts`, `web/src/lib/map/layers.ts`, tested with `web/tests/fixtures/green-infrastructure.json` |
| Earlier decisions | [ADR-0006](../../decisions/0006-canopy-cover-source-and-ward-vintage.md), [ADR-0008](../../decisions/0008-accessible-greenspace-function-types.md) |
| The site as it was, with its map layer, methodology and glossary text | commit `b4a1c87` |

A data refresh carries the parked rows forward and does not fetch them again.

## Better data to try first

Neither has been tested on Cholsey.
- **Trees:** Forest Research's [Trees Outside Woodland map](https://forestresearch.gov.uk/tools-and-resources/trees-outside-woodland-map), added to the National Forest Inventory woodland map. It maps canopy over 3 metres tall from laser scans, under the Open Government Licence, so it should give a real figure for each parish. The scans date from 2016 to 2022.
- **Green space:** Natural England's [Green and Blue Infrastructure data](https://www.data.gov.uk/dataset/green-and-blue-infrastructure-england). Check first whether it includes common land and open access land. Distance to the nearest green space or path may suit a village better than area per person.

## How to bring one back

1. If the source is new, write its fetcher and calculation, with an ADR.
2. Remove `parked: true` from the metric in `config/metrics.yaml` and add it to a story there.
3. Move its page text back to `content/metrics/` and add the story heading to `content/home.md`. Restore its methodology and glossary entries from commit `b4a1c87`.
4. Run `cd pipeline && uv run python scripts/build_metrics_csv.py`.
5. For the green space map layer, run `uv run python scripts/bake_map_assets.py --greenspace-only` and restore the layer's drawing code in `web/src/lib/map/` and `MapIsland.astro` from commit `b4a1c87`.
6. Update the tests that name the topics on the site, and supersede ADR-0021.
