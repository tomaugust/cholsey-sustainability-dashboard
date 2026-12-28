# 2026-12-28 — Focus the site on energy

- **Phase / tasks:** P11.1 to P11.3
- **Branch / PR:** `phase-11-energy-focus` / PR #11, squash-merged
- **Agent / person:** Claude Code agent, asked for by Tom

## Goal
Take tree cover and green space off the site, make it about renewable energy, and keep a record of the work.

## Done
- P11.1: `parked: true` in `config/metrics.yaml`. Parked rows stay in `metrics.csv` (unchanged, byte for byte) and are left out of `web/src/data/`.
- P11.2: two home stories, solar panels and heat pumps first. Removed the two topic pages, the green space map layer and its credit, and the related methodology and glossary text. New social card.
- P11.3: ADR-0021 and `docs/parked/green-infrastructure/`.

## Decisions
- ADR-0021 (Accepted). Electricity and gas use stay on the site.

## Verification
- `pytest` 381, Vitest 72 and Playwright 70 passed; CI green on the merged commit.
- Review cycle 1 found the Ordnance Survey credit for the parish boundaries had gone with the green space data: restored, with contract and footer tests. Cycle 2: no blocking findings.
- Home page on a 390 x 844 phone: 3.6 to 2.9 screens.
- Browser tests that opened the two removed pages now open solar. Two that needed canopy data ("No data" and "Same ward" pins) are covered by the fixture build and unit tests instead.

## Not done / follow-ups
- The replacement tree map has not been tested on Cholsey; it is described in the record.
