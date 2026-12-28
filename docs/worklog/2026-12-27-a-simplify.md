# 2026-12-27 — Simplify the site into a short local story

- **Phase / tasks:** P10.1 to P10.9
- **Branch / PR:** `phase-10-simplify` / PR #10, squash-merged as `bef2b0e`
- **Agent / person:** Claude Code agent, plan approved by Tom

## Goal
Act on the general-audience review: fewer words and numbers, more impact, no loss of traceability (ADR-0020).

## Done
- P10.1: ADR-0020, Phase 10 in the development plan, budget tests written first (15 of 15 failed on the old site).
- P10.2: `short_label`, `measure`, `plain`, `reliability` and `stories` in `config/metrics.yaml`, validated in `registry.py`. New `plain.ts`, `story.ts`, `strip.ts`. Calculated changes carry a provenance block naming both source rows.
- P10.3: home page is three story cards, the 3D map, and one line on sources.
- P10.4: topic pages lead with the answer; every-parish charts, tables and sources are under "Show the detail".
- P10.5: phone menu, footer links, Compare page removed, one draft notice for the site.
- P10.6: canopy map marks the four parishes in Cholsey's ward as "Same ward"; stale zoom text removed.
- P10.7: shorter copy (all still `draft`), review pack regenerated.

## Decisions
- ADR-0020 (Accepted).
- The comparison strip became three labelled bars, so it no longer needs a legend.
- Actions are listed once per page, not once per metric: electricity and gas shared all three.
- `~` marks an estimate everywhere (it was `*` on maps and bar charts).
- Changes compare the first and last years that Cholsey, the district and England all cover (2015 to 2024).
- Home map keeps an overview plus one layer per story.

## Verification
- Phone length at 390 x 844: home 15.0 to 3.6 screens, Home energy 10.7 to 4.4, canopy 6.1 to 2.6.
- Home page visible words about 260; the review counted about 2,500 before, by a looser method that included some collapsed text.
- `pytest` 377 passed; Vitest 73 passed; Playwright 86 passed; ruff, eslint, prettier clean.
- Lighthouse mobile 100/100/100 (performance, accessibility, best practices) on home and Home energy.
- Before and after screenshots: `docs/screenshots/phase-10/`.

## Review (PR #10, Opus, cycle 1)
Five findings, all fixed: gas copy wrongly said cold winters move the figure (DESNZ gas data is weather-corrected); headline figures lacked the `~` estimate mark; the verdict sat under the change figures but compares levels, so it moved below the bars; an opened "i" panel broke its row in Chrome; bars stayed empty if script files failed to load. Also restored "air source" in the heat pump copy and fixed small edge cases.

Cycle 2: no blocking findings; two small wording suggestions taken. CI green, merged, Pages deploy checked (three stories live, `noindex` still on, `/compare/` gone).

## Not done / carried over
- Five-person phone test and reviewer "S" approval (docs/launch-checklist.md).

## Handoff notes
- The budget tests are tight on purpose. To add something to the home page, take something away.
- A metric with `reliability` other than `normal` must have a `caveat` in its content file or the build fails.
- Generated sentences are in `web/src/lib/story.ts`, not in `content/`, so the review pack points the reviewer to the live page.
