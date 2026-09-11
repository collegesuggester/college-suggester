"""Builds the College Suggester Lead Import Template (Excel).

Columns map 1:1 to the `leads` / `lead_enquiries` tables in docs/04-database-design.md.
"""
from datetime import date
from pathlib import Path

from openpyxl import Workbook

from catalogue import BUDGET_RANGES, CLASS_QUALIFICATIONS, COURSES, ENTRANCE_EXAMS, IMPORT_SOURCES, STATES_AND_UTS
from xlsx_kit import Lists, build_data_sheet, build_field_guide, build_readme

OUT = Path(__file__).resolve().parents[1] / "docs" / "templates" / "College_Suggester_Lead_Import_Template.xlsx"
MAX_ROW = 2000  # validations prepared for this many rows

LISTS_SHEET = Lists({
    "Class / Qualification": CLASS_QUALIFICATIONS,
    "Course": COURSES,
    "Entrance Exams (suggestions)": ENTRANCE_EXAMS,
    "States & UTs": STATES_AND_UTS,
    "Budget": BUDGET_RANGES,
    "Source": IMPORT_SOURCES,
})
ref = LISTS_SHEET.ref

# Tuple format and validation rules: see xlsx_kit.py. Database column in "Used for".
LEADS = [
    ("Student Name", True, 26, "Full name of the student.", "Example Student (EXAMPLE ROW)",
     "leads.name - partner's lead list, messages", None),
    ("Mobile Number", True, 16,
     "10-digit Indian mobile number starting with 6-9, e.g. 9876543210. "
     "+91, 0 and spaces are removed automatically during import.", 9876543210,
     "leads.phone - duplicate check, partner's Call button", ("whole", 6000000000, 9999999999, "warning")),
    ("WhatsApp Number", False, 16, "Leave blank if it's the same as the mobile number.", "",
     "leads.whatsapp_phone - partner's WhatsApp button", ("whole", 6000000000, 9999999999, "warning")),
    ("Email", False, 24, "Optional.", "student@example.com", "leads.email", None),
    ("Class / Qualification", False, 18, "Choose from dropdown (or type).", "Class 12 (passed)",
     "leads.class_qualification", ("list", ref("Class / Qualification"), False)),
    ("Course Interested", False, 28, "Choose from dropdown. If not listed, type it (click Yes on the warning).",
     "B.Tech - Computer Science (CSE)", "leads.preferred_course - partner's list, reports",
     ("list", ref("Course"), False)),
    ("12th Percentage", False, 11, "Number 0-100 without the % sign.", 72,
     "leads.percentage - partner's list, college matching", ("decimal", 0, 100)),
    ("Entrance Exam", False, 18, "Exam taken or planned (dropdown or type).", "JEE Main",
     "leads.entrance_exam", ("list", ref("Entrance Exams (suggestions)"), False)),
    ("Preferred City", False, 16, "City where the student wants to study.", "Bhubaneswar",
     "leads.preferred_city_text - partner's list", None),
    ("Preferred State", False, 18, "Choose from dropdown.", "Odisha", "leads.preferred_state",
     ("list", ref("States & UTs"), True)),
    ("Budget", False, 16, "Total course budget - choose a range.", "₹5-10 Lakh",
     "leads.budget_min / budget_max - partner's list", ("list", ref("Budget"), True)),
    ("Source", False, 14,
     "Where this lead came from. Leave blank to use the source you choose when uploading the file.", "Instagram",
     "leads.source_channel - 'which channel to spend money on' report (admin-only)", ("list", ref("Source"), True)),
    ("Campaign", False, 22,
     "Optional, e.g. 'KIIT Sept Instagram'. Blank = the campaign chosen at upload. Never shown to partners.",
     "KIIT Sept Instagram", "leads.campaign - reports (admin-only)", None),
    ("Enquiry Date", False, 13, "Date the student enquired (DD-MM-YYYY). Blank = the upload date.", date(2026, 9, 10),
     "lead_enquiries.occurred_at - response-time reports", ("date",)),
    ("Remarks", False, 36, "Any note for the partner.", "Wants hostel; call after 6 pm",
     "First remark in the lead's history - shown to the partner", None),
]

SHEETS = [("Leads", LEADS, "One row per student.")]

README_LINES = [
    ("title", "College Suggester - Lead Import Template"),
    ("sub", "Version 1.0 · September 2026 · For admin use: leads from Instagram / Facebook ads, phone calls, "
            "walk-ins or any other list"),
    ("h", "What is this file for?"),
    ("p", "Put leads collected outside the website into the 'Leads' sheet, then upload the file in "
          "Admin Panel › Leads › Import. The leads are assigned to a partner and appear in that partner's lead list."),
    ("h", "How to use it"),
    ("p", "1.  Fill one row per student. Only Student Name and Mobile Number are required."),
    ("p", "2.  Admin Panel › Leads › Import sheet → upload this file."),
    ("p", "3.  Choose the Source (Instagram, Facebook, …) and Campaign for the whole file - used for rows where "
          "those columns are blank."),
    ("p", "4.  Choose the partner: all leads to one partner, or split evenly between several partners."),
    ("p", "5.  Tick the confirmation that these students agreed to be contacted by College Suggester."),
    ("p", "6.  Read the import summary: added · kept with their existing partner · invalid (with row numbers)."),
    ("h", "Colours"),
    ("req", "Orange heading = REQUIRED (Student Name, Mobile Number)."),
    ("opt", "Blue heading = optional. The more you fill, the better the partner can help the student."),
    ("ex", "Grey italic row 2 = EXAMPLE only (marked '(EXAMPLE ROW)'). You can leave it - the import ignores it. "
           "Start your data from row 3."),
    ("h", "What happens to duplicates?"),
    ("p", "•  Same mobile number twice in this file → saved once, details combined."),
    ("p", "•  Student already in the system with a partner → stays with that partner (never moved). "
          "That partner sees 'Enquired again'. Your summary shows how many."),
    ("p", "•  Invalid mobile numbers → not imported. They're listed with row numbers so you can fix them and upload again."),
    ("h", "What the partner sees"),
    ("p", "Name, mobile number (partly hidden, with Call and WhatsApp buttons), course, %, city, budget and remarks. "
          "Source and Campaign are visible to admin only."),
    ("h", "Rules"),
    ("p", "✔  Mobile: 10 digits starting with 6, 7, 8 or 9."),
    ("p", "✔  Percentage: a number 0-100 without the % sign."),
    ("p", "✔  Dates: DD-MM-YYYY."),
    ("p", "✔  Only students who agreed to be contacted by College Suggester (e.g. filled your ad form, called you, "
          "visited the office). This is required by India's data protection law (DPDP Act)."),
    ("p", "✔  Using your own sheet instead? Common column names ('Name', 'Phone', 'Contact No.', 'Mobile') are "
          "recognised automatically. You'll be asked to match any unknown columns once - it's remembered next time."),
    ("h", "Questions?"),
    ("p", "Contact the College Suggester website team."),
]


def main():
    wb = Workbook()
    build_readme(wb, README_LINES)
    leads = build_data_sheet(wb, "Leads", LEADS, MAX_ROW,
                             number_formats={"Mobile Number": "0", "WhatsApp Number": "0"})
    leads.sheet_properties.tabColor = "F59E0B"
    build_field_guide(wb, SHEETS)
    LISTS_SHEET.build_sheet(wb)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    wb.save(OUT)
    print(f"Saved {OUT}")


if __name__ == "__main__":
    main()
