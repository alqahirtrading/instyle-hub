#!/usr/bin/env python3
"""Strip protected auth system COPY blocks and unsafe dump footers."""
import re
import sys
from pathlib import Path

src = Path(sys.argv[1])
dst = Path(sys.argv[2])
text = src.read_text()

protected = (
    "schema_migrations",
    "instances",
)

for table in protected:
    text = re.sub(
        rf"\n--\n-- Data for Name: {table}; Type: TABLE DATA; Schema: auth; Owner: -\n--\n\n"
        rf"COPY auth\.{table}.*?\n\\\.\n",
        "\n",
        text,
        flags=re.S,
    )
    text = re.sub(rf"COPY auth\.{table}.*?\n\\\.\n", "", text, flags=re.S)
    if f"COPY auth.{table}" in text:
        sys.exit(f"Failed to strip auth.{table}")

# pg_dump 17 may emit \restrict/\unrestrict — remove them
text = re.sub(r"^\\(?:un)?restrict .*$", "", text, flags=re.M)

# Make setval resilient: only run if sequence exists
text = re.sub(
    r"^SELECT pg_catalog\.setval\('([^']+)',\s*([^,]+),\s*([^)]+)\);$",
    r"SELECT CASE WHEN to_regclass('\1') IS NOT NULL "
    r"THEN pg_catalog.setval('\1', \2, \3) END;",
    text,
    flags=re.M,
)

dst.write_text(text)
print(f"Wrote {dst} ({dst.stat().st_size} bytes)")
