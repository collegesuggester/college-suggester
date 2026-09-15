"""Master lists for the Excel templates.

The data itself lives in data/catalogue.json (single source of truth, also used by
prisma/seed.ts for the database), so the templates and the database can never disagree.
"""
import json
from pathlib import Path

_DATA = json.loads((Path(__file__).resolve().parents[1] / "data" / "catalogue.json").read_text(encoding="utf-8"))

STATES_AND_UTS = [s["name"] for s in _DATA["statesAndUts"]]
COURSE_CATEGORIES = [c["name"] for c in _DATA["courseCategories"]]
COURSES = [c["name"] for c in _DATA["courses"]]
ENTRANCE_EXAMS = [e["name"] for e in _DATA["entranceExams"]]

# Same ranges are used by the website forms (editable later in admin settings).
BUDGET_RANGES = [b["label"] for b in _DATA["budgetRanges"]]

# Channels an admin can pick for imported leads (subset of leads.source_channel).
IMPORT_SOURCES = [s["label"] for s in _DATA["importSources"]]

CLASS_QUALIFICATIONS = list(_DATA["classQualifications"])
