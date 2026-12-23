#!/usr/bin/env python3
"""Turn docs/mvp-progress.md's tables into the progress dashboard's JSON (one row per item;
screens get a Design row and a Build row). Usage: scripts/progress-json.py > progress.json"""
import json
import re
import sys
from pathlib import Path

doc = Path(__file__).resolve().parent.parent / "docs" / "mvp-progress.md"
rows, area = [], None
for line in doc.read_text().splitlines():
    if line.startswith("## "):
        area = line[3:].split(" (")[0].strip()
        continue
    if not line.startswith("|") or set(line) <= set("|- ") or area is None:
        continue
    cells = [c.strip() for c in line.strip("|").split("|")]
    if cells[0] in ("Item", "Screen", "Feature"):
        continue
    if area == "Screens":
        for stage, status in (("Design", cells[1]), ("Build", cells[2])):
            rows.append({"area": area, "item": cells[0], "stage": stage, "status": status, "notes": ""})
    else:
        notes = cells[2] if len(cells) > 2 else ""
        rows.append({"area": area, "item": cells[0], "stage": "", "status": cells[1], "notes": notes})
# The dashboard knows a few statuses; anything after the status word ("done (Stripe-hosted)")
# moves to the notes, so the row still counts as done.
STATUSES = ("done", "first pass", "in progress", "next", "not started", "blocked")
for r in rows:
    raw = r["status"]
    word = next((w for w in STATUSES if raw.lower().startswith(w)), raw)
    extra = raw[len(word):].strip(" :;()") if word != raw else ""
    # The dashboard has no "first pass": it's built and waiting on the owner, so in progress.
    if word == "first pass":
        word, extra = "in progress", ("first pass, " + extra) if extra else "first pass"
    r["status"] = word
    if extra:
        r["notes"] = f"{extra}. {r['notes']}".strip(". ") if r["notes"] else extra
for i, r in enumerate(rows, 1):
    r["id"] = f"r{i:02d}"
json.dump(rows, sys.stdout, indent=1, ensure_ascii=False)
