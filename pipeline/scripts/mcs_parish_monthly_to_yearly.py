#!/usr/bin/env python3
"""Turn MCS's monthly parish files into yearly totals (P3.11, ADR-0019).

MCS supplied monthly counts per parish and technology. Only yearly totals are
needed (and published): monthly counts in the smallest parishes are one or two,
which is needless detail. This reads a folder of MCS files named
"MCS Heat Pump Installations - <Parish>.csv" / "MCS Solar PV Installations -
<Parish>.csv", checks every row and column total (via
`parse_parish_monthly_csv`) and writes `Year,Total` files under
`fetch/reference_data/mcs_installations/parishes/<technology>/<slug>.csv`.

The monthly originals are not committed. Run:

    cd pipeline && uv run python scripts/mcs_parish_monthly_to_yearly.py "<folder>"
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from cholsey_pipeline.fetch.mcs_installations import (
    REFERENCE_DATA_DIR,
    parish_slug,
    parse_parish_monthly_csv,
)

TECH = {"Heat Pump": "heat_pump", "Solar PV": "solar_pv"}
NAME = re.compile(r"MCS (Heat Pump|Solar PV) Installations - (.+)\.csv$")


def main(folder: Path) -> None:
    written = 0
    for path in sorted(folder.glob("*.csv")):
        m = NAME.match(path.name)
        if not m:
            raise SystemExit(f"unexpected file name: {path.name}")
        technology, parish = TECH[m.group(1)], m.group(2)
        yearly = parse_parish_monthly_csv(path.read_text(encoding="utf-8"))
        out = REFERENCE_DATA_DIR / "parishes" / technology / f"{parish_slug(parish)}.csv"
        out.parent.mkdir(parents=True, exist_ok=True)
        lines = ["Year,Total", *(f"{y},{n}" for y, n in sorted(yearly.items()))]
        out.write_text("\n".join(lines) + "\n", encoding="utf-8")
        written += 1
    print(f"wrote {written} yearly files under {REFERENCE_DATA_DIR / 'parishes'}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(Path(sys.argv[1]))
