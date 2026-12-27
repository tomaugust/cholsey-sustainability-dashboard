# 0020. Simplify the site into a short local story (deviates from spec §6)

- **Status:** Accepted by Tom (approval of the Phase 10 plan, 2026-12-27).
- **Date:** 2026-12-27
- **Deciders:** Project lead (choices below), Claude Code agent (detail)
- **Related:** Phase 10; spec §6; ADR-0013 (metric config), ADR-0014 (three-points rule), ADR-0016 (content approval), ADR-0018 (3D map)

## Context

A review for a general local audience found that the site read as a report. On a phone the home page was 15 screens long with about 2,500 words and 320 numbers, and the same facts appeared four or five times. Spec §6 asks for headline tiles for each metric and a comparison page.

## Decision

1. **Home is a story, not tiles.** Three cards (energy at home, clean energy, nature), each with one plain-language headline, one Cholsey / South Oxfordshire / England comparison, one action and one sources panel. The grouping lives in `stories` in `config/metrics.yaml`.
2. **The Compare page is removed.** All nine parishes stay on every topic page, under "Show the detail".
3. **The 3D map sits below the story**, with an overview and one layer per story.
4. **Topic pages lead with the answer.** The first trend chart shows Cholsey, the district and England only. The full chart with every comparator parish is in "Show the detail" on the same page, so the three-points rule (ADR-0014) is met per page and by every detail chart, not by the short chart.
5. **Neutral wording for weaker data.** Each metric has a `reliability` (`normal`, `undercount`, `ward_level`). Where it is not `normal`, the site says "higher" or "lower", never "better" or "worse", and shows a caveat. On the canopy map, parishes that share Cholsey's ward figure say so and get no block.
6. **Plain units** ("1 in 9 homes", "17% less than in 2015") are rounded from the same rows. A calculated change has its own provenance block listing both source figures.
7. **Budget tests** (`web/e2e/budget.spec.ts`) cap page length, words and numbers so the site does not grow back.

## Consequences

- Every value still has provenance on the page; it is one tap away instead of always printed.
- The specification is not edited. This ADR records the deviation from §6.
- Done before reviewer "S" reads the content, so one approval covers the final wording.
- To revisit: the Compare page can be restored from git history at commit `02ee669`.
