"""Builds the College Suggester University Data Template (Excel)."""
from datetime import date
from pathlib import Path

from openpyxl import Workbook

from catalogue import COURSE_CATEGORIES, COURSES, ENTRANCE_EXAMS, STATES_AND_UTS
from xlsx_kit import Lists, build_data_sheet, build_field_guide, build_readme

OUT = Path(__file__).resolve().parents[1] / "docs" / "templates" / "College_Suggester_University_Data_Template.xlsx"
MAX_ROW = 600  # validations prepared for this many rows

# ---------------------------------------------------------------- lists
LISTS = {
    "States & UTs": STATES_AND_UTS,
    "University Type": [
        "Private University", "Deemed-to-be University", "State Public University", "Central University",
        "Institute of National Importance", "Autonomous College", "Affiliated College", "Standalone Institute",
    ],
    "NAAC Grade": ["A++", "A+", "A", "B++", "B+", "B", "C", "Not accredited"],
    "NIRF Category": [
        "Overall", "University", "Engineering", "Management", "Medical", "Dental", "Pharmacy", "Law",
        "Architecture & Planning", "College", "Agriculture & Allied", "Innovation",
    ],
    "Hostel": ["Boys & Girls", "Boys only", "Girls only", "No hostel"],
    "Admission Status": ["Open", "Opening Soon", "Closing Soon", "Closed"],
    "Yes / No": ["Yes", "No"],
    "Show on website?": ["No - Hidden", "Yes - Live"],
    "Course Category": COURSE_CATEGORIES,
    "Course": COURSES,
    "Level": ["UG", "PG", "Diploma", "Integrated (UG+PG)", "PhD"],
    "Mode": ["Full-time", "Part-time", "Online", "Distance"],
    "Yes / No / Not sure": ["Yes", "No", "Not sure"],
    "Date Event": [
        "Application Start", "Application Last Date", "Entrance Exam", "Result",
        "Counselling / Seat Allotment", "Fee Payment Last Date", "Classes Start", "Other",
    ],
    "Entrance Exams (suggestions)": ENTRANCE_EXAMS,
}
LISTS_SHEET = Lists(LISTS)
list_ref = LISTS_SHEET.ref


UNI_NAMES = f"=Universities!$A$2:$A${MAX_ROW}"

# ---------------------------------------------------------------- column definitions
# Tuple format and validation rules: see xlsx_kit.py
UNIVERSITIES = [
    ("University Name", True, 42, "Official full name, exactly as on the university website.",
     "Sample Institute of Technology (EXAMPLE ROW)", "Page title, search, cards, compare", None),
    ("Show on website?", True, 14,
     "Yes - Live = students can see it (all orange columns filled and verified). "
     "No - Hidden = saved in the admin panel but not shown to students.", "Yes - Live",
     "Controls what students can see; can be changed any time in the admin panel",
     ("list", list_ref("Show on website?"), True)),
    ("Short / Popular Name", False, 16, "Name students commonly use.", "SIT", "Cards, search", None),
    ("University Type", True, 24, "Choose from dropdown.", "Private University", "Search filter 'University Type', compare",
     ("list", list_ref("University Type"), True)),
    ("Established Year", False, 12, "4-digit year.", 2005, "University page overview", ("whole", 1800, 2030)),
    ("State", True, 18, "Choose from dropdown.", "Odisha", "Search filter 'State', page, compare",
     ("list", list_ref("States & UTs"), True)),
    ("City", True, 16, "City name.", "Bhubaneswar", "Search filter 'City', cards, compare", None),
    ("Full Address", False, 32, "Campus address.", "Plot 1, Example Road, Bhubaneswar", "University page", None),
    ("Pincode", False, 10, "6 digits.", 751000, "University page, local SEO", ("whole", 100000, 999999)),
    ("Official Website", True, 28, "Full link starting with https://", "https://www.example.edu",
     "Source reference (not shown as a link to students)", None),
    ("Approvals / Recognitions", False, 22, "Separate with ;  e.g. UGC; AICTE; NMC; PCI; BCI",
     "UGC; AICTE", "University page, compare", None),
    ("NAAC Grade", False, 12, "Choose from dropdown.", "A", "Cards, compare, 'Ranking' filter",
     ("list", list_ref("NAAC Grade"), True)),
    ("NIRF Rank", False, 10, "Number only. Leave blank if not ranked.", 150, "'Ranking' filter, compare",
     ("whole", 1, 5000)),
    ("NIRF Category", False, 18, "Category of the NIRF rank.", "Engineering", "Shown next to rank",
     ("list", list_ref("NIRF Category"), True)),
    ("NIRF Year", False, 10, "Year of the NIRF list.", 2025, "Shown next to rank", ("whole", 2016, 2030)),
    ("Other Rankings / Awards", False, 26, "Separate with ;", "Example Ranking 2025 - Top 100",
     "University page", None),
    ("Campus Size (acres)", False, 12, "Number only.", 50, "University page 'Campus'", ("decimal", 0, 100000)),
    ("Hostel Available", True, 16, "Choose from dropdown.", "Boys & Girls", "'Hostel' filter, compare, page",
     ("list", list_ref("Hostel"), True)),
    ("Hostel Fee per Year - Min (Rs)", False, 16, "Rupees as a number, no commas or text.", 80000,
     "University page 'Hostel', compare", ("whole", 0, 10000000)),
    ("Hostel Fee per Year - Max (Rs)", False, 16, "Rupees as a number.", 150000,
     "University page 'Hostel', compare", ("whole", 0, 10000000)),
    ("Admission Status", True, 16, "Choose from dropdown.", "Open", "'Admissions Open' badge, filter",
     ("list", list_ref("Admission Status"), True)),
    ("Short Overview", True, 45, "2-3 lines, max ~300 characters. Shown on cards and search results.",
     "Private university in Bhubaneswar known for engineering and management programmes.",
     "Cards, search results, Google description", None),
    ("Detailed About", False, 60, "Full description (a few paragraphs).",
     "Longer description of history, campus, academics and student life.", "University page 'Overview'", None),
    ("Key Highlights", False, 40, "Short points separated with ;", "NAAC A; 50-acre campus; 100+ recruiters",
     "University page highlights", None),
    ("Facilities", False, 40, "Separate with ;  e.g. Library; Wi-Fi; Labs; Sports; Medical; Transport; Cafeteria; Gym",
     "Library; Wi-Fi; Labs; Sports; Medical", "University page 'Campus'", None),
    ("Placement Year", False, 10, "Batch/year the placement figures belong to.", 2025, "Placement section",
     ("whole", 2015, 2030)),
    ("Placement %", False, 11, "Number 0-100, no % sign.", 85, "Cards, 'Placement' filter, compare",
     ("decimal", 0, 100)),
    ("Highest Package (LPA)", False, 12, "Lakh per annum, number only.", 20, "Placement section, compare",
     ("decimal", 0, 1000)),
    ("Average Package (LPA)", False, 12, "Lakh per annum.", 6.5, "Placement section, compare",
     ("decimal", 0, 1000)),
    ("Median Package (LPA)", False, 12, "Lakh per annum.", 5.5, "Placement section", ("decimal", 0, 1000)),
    ("Top Recruiters", False, 34, "Separate with ;", "Company A; Company B; Company C", "Placement section", None),
    ("Admission Process", False, 45, "Steps, separated with ;",
     "Apply online; Entrance test or merit; Counselling; Fee payment", "University page 'Admission Process'", None),
    ("'Without Donation' / Direct Admission claim allowed?", True, 20,
     "Yes ONLY if officially and legally true for this university. Otherwise No.", "No",
     "Controls whether such claims may appear (compliance rule)", ("list", list_ref("Yes / No"), True)),
    ("Proof for the claim", False, 30, "Required if previous column is Yes: link to official notice.", "",
     "Internal compliance record", None),
    ("Show on Homepage 'Popular Universities'?", False, 14, "Yes / No.", "Yes", "Homepage section",
     ("list", list_ref("Yes / No"), True)),
    ("Logo File Name", False, 20, "File name in the images folder you send.", "sit-logo.png", "Cards, page header",
     None),
    ("Campus Image File Names", False, 34, "Separate with ;", "sit-campus-1.jpg; sit-hostel-1.jpg",
     "Cards, gallery", None),
    ("Brochure Link", False, 28, "Official brochure link (optional).", "https://www.example.edu/brochure.pdf",
     "Internal reference", None),
    ("Data Source URL(s)", True, 34, "Where this data came from (official site / brochure / notice). Separate with ;",
     "https://www.example.edu/admissions", "Accuracy record - no guessed data", None),
    ("Last Verified On", True, 14, "Date you checked the data (DD-MM-YYYY).", date(2026, 9, 10),
     "Shows data freshness to admin", ("date",)),
    ("Verified By", True, 16, "Name of the person who filled/checked the row.", "Ravi (Admin)", "Internal", None),
    ("Notes for Admin", False, 30, "Anything the website team should know. Not shown on the website.", "",
     "Internal", None),
]

COURSES = [
    ("University Name", True, 42, "Choose from dropdown (comes from the Universities sheet).",
     "Sample Institute of Technology (EXAMPLE ROW)", "Links course to university",
     ("list", UNI_NAMES, True)),
    ("Course Category", True, 20, "Choose from dropdown.", "Engineering", "Course menu, 'Explore Courses'",
     ("list", list_ref("Course Category"), True)),
    ("Course", True, 30, "Choose from dropdown. If not listed, type it (a warning will appear - click Yes).",
     "B.Tech - Computer Science (CSE)", "Search 'Course' filter, course pages, compare",
     ("list", list_ref("Course"), False)),
    ("Specialisation / Branch", False, 22, "Optional extra detail.", "with Cloud Computing", "Course detail", None),
    ("Level", True, 14, "Choose from dropdown.", "UG", "Filters, course page", ("list", list_ref("Level"), True)),
    ("Duration (Years)", True, 10, "Number, e.g. 4 or 1.5", 4, "Cards, compare", ("decimal", 0.5, 10)),
    ("Mode", False, 12, "Choose from dropdown.", "Full-time", "Course detail", ("list", list_ref("Mode"), True)),
    ("Total Course Fee (Rs)", True, 16, "Full course tuition in rupees, number only (e.g. 1400000, not '14 Lakh').",
     1400000, "'Fees' filter, 'Approx. Fee' on cards, compare, % finder budget match", ("whole", 0, 100000000)),
    ("Fee per Year (Rs)", False, 14, "Rupees per year, number only.", 350000, "University page 'Fees'",
     ("whole", 0, 100000000)),
    ("Fee Notes", False, 30, "e.g. excludes hostel; varies by category; one-time charges.",
     "Excludes hostel and exam fees", "University page 'Fees'", None),
    ("Eligibility", True, 40, "In words, as per official rules.", "10+2 with PCM, minimum 60% aggregate",
     "Search results 'Eligibility', course & university pages", None),
    ("Minimum Qualifying % (General)", True, 14,
     "Number 0-100. VERY IMPORTANT: powers 'Find College Based on Your Percentage'.", 60,
     "Percentage finder (Good / Moderate Match)", ("decimal", 0, 100)),
    ("Minimum % (Reserved Categories)", False, 14, "Number 0-100, if different.", 55, "Eligibility detail",
     ("decimal", 0, 100)),
    ("Required Subjects", False, 16, "e.g. PCM / PCB / Any stream", "PCM", "Eligibility detail", None),
    ("Entrance Exams Accepted", False, 28, "Separate with ;  (see Lists sheet for suggestions)",
     "JEE Main; University's own test", "Course page, entrance-exam content", None),
    ("Direct Admission Available?", False, 14, "Yes only if officially offered.", "No",
     "Only shown where legally/factually true", ("list", list_ref("Yes / No / Not sure"), True)),
    ("Total Seats", False, 10, "Number.", 240, "Course detail", ("whole", 0, 100000)),
    ("Application Fee (Rs)", False, 12, "Number.", 1000, "Admission section", ("whole", 0, 100000)),
    ("Admission Status", False, 14, "Leave blank to use the university's status.", "Open", "Course badge",
     ("list", list_ref("Admission Status"), True)),
    ("Application Last Date", False, 14, "DD-MM-YYYY", date(2027, 5, 31), "Important dates, badges", ("date",)),
    ("Course Placement %", False, 11, "Number 0-100, if available for this course.", 88, "Course detail",
     ("decimal", 0, 100)),
    ("Course Average Package (LPA)", False, 12, "Lakh per annum.", 7, "Course detail", ("decimal", 0, 1000)),
    ("Popular course at this university?", False, 14, "Yes = shown under 'Popular Courses' on the card.", "Yes",
     "University cards", ("list", list_ref("Yes / No"), True)),
    ("Data Source URL", True, 30, "Official page for this course/fee.", "https://www.example.edu/btech-cse",
     "Accuracy record", None),
    ("Last Verified On", True, 14, "DD-MM-YYYY", date(2026, 9, 10), "Data freshness", ("date",)),
]

DATES = [
    ("University Name", True, 42, "Choose from dropdown.", "Sample Institute of Technology (EXAMPLE ROW)",
     "University page 'Important Dates'", ("list", UNI_NAMES, True)),
    ("Event", True, 26, "Choose from dropdown.", "Application Last Date", "Important Dates table",
     ("list", list_ref("Date Event"), False)),
    ("Course (blank = all courses)", False, 28, "Only if the date is for one course.", "", "Course-specific dates",
     None),
    ("Date", True, 14, "DD-MM-YYYY. If the exact date isn't announced, enter the expected date and mark Tentative = Yes.",
     date(2027, 5, 31), "Important Dates table", ("date",)),
    ("Tentative?", True, 11, "Yes if not officially confirmed.", "No", "Shows 'Tentative' label",
     ("list", list_ref("Yes / No"), True)),
    ("Notes", False, 34, "Optional.", "Online application only", "Important Dates table", None),
    ("Source URL", True, 30, "Official notice link.", "https://www.example.edu/notice", "Accuracy record", None),
]

SCHOLARSHIPS = [
    ("University Name", True, 42, "Choose from dropdown.", "Sample Institute of Technology (EXAMPLE ROW)",
     "University page 'Scholarships'", ("list", UNI_NAMES, True)),
    ("Scholarship Name", True, 28, "Official name.", "Merit Scholarship", "Scholarships section", None),
    ("Who Can Get It", True, 40, "Criteria in words.", "Students scoring 90%+ in Class 12", "Scholarships section",
     None),
    ("Benefit", True, 26, "e.g. 50% tuition waiver / Rs 25,000 per year", "50% tuition fee waiver in year 1",
     "Scholarships section", None),
    ("Applicable Courses", False, 26, "Blank = all courses. Separate with ;", "All B.Tech programmes",
     "Scholarships section", None),
    ("How to Apply", False, 32, "Short steps.", "Automatic at admission based on marks", "Scholarships section",
     None),
    ("Source URL", True, 30, "Official page.", "https://www.example.edu/scholarships", "Accuracy record", None),
]

FAQS = [
    ("University Name", True, 42, "Choose from dropdown.", "Sample Institute of Technology (EXAMPLE ROW)",
     "University page 'FAQs' (+ Google FAQ results)", ("list", UNI_NAMES, True)),
    ("Question", True, 45, "Question students/parents actually ask.", "Is hostel available for first-year students?",
     "FAQ accordion", None),
    ("Answer", True, 60, "Clear, factual answer (2-4 lines).",
     "Yes. Separate hostels for boys and girls are available on campus.", "FAQ accordion", None),
]

# ---------------------------------------------------------------- pre-filled drafts
# Only stable identity facts (name, type, location, official website). Everything else is left
# blank on purpose: fees, eligibility, rankings and placements must come from the client's
# verification, never from guesses. All rows are hidden from students until the client makes them live.
_UNVERIFIED = "Website team - NOT VERIFIED"
_NOTE = ("Pre-filled by the website team with name, type, location and website only. "
         "Please verify, fill the remaining orange columns and the Courses sheet, "
         "then set 'Show on website?' = Yes - Live.")


def _draft(name, short, utype, state, city, website, overview, homepage="No", note=_NOTE):
    return {
        "University Name": name, "Show on website?": "No - Hidden", "Short / Popular Name": short,
        "University Type": utype, "State": state, "City": city, "Official Website": website,
        "Short Overview": overview, "'Without Donation' / Direct Admission claim allowed?": "No",
        "Show on Homepage 'Popular Universities'?": homepage, "Data Source URL(s)": website,
        "Verified By": _UNVERIFIED, "Notes for Admin": note,
    }


PREFILL = {
    "Universities": [
        _draft("Kalinga Institute of Industrial Technology", "KIIT", "Deemed-to-be University", "Odisha",
               "Bhubaneswar", "https://kiit.ac.in", "Deemed-to-be university in Bhubaneswar, Odisha.", "Yes"),
        _draft("Siksha 'O' Anusandhan", "SOA", "Deemed-to-be University", "Odisha", "Bhubaneswar",
               "https://www.soa.ac.in", "Deemed-to-be university in Bhubaneswar, Odisha."),
        _draft("Amity University, Noida", "Amity Noida", "Private University", "Uttar Pradesh", "Noida",
               "https://www.amity.edu", "Private university in Noida, Uttar Pradesh.", "Yes"),
        _draft("SRM Institute of Science and Technology", "SRMIST", "Deemed-to-be University", "Tamil Nadu",
               "Chennai (Kattankulathur)", "https://www.srmist.edu.in",
               "Deemed-to-be university at Kattankulathur, Chennai, Tamil Nadu.", "Yes"),
        _draft("Vellore Institute of Technology", "VIT", "Deemed-to-be University", "Tamil Nadu", "Vellore",
               "https://vit.ac.in", "Deemed-to-be university in Vellore, Tamil Nadu.", "Yes"),
        _draft("Centurion University of Technology and Management", "Centurion", "Private University", "Odisha",
               "Paralakhemundi", "https://cutm.ac.in", "Private university in Odisha.",
               note=_NOTE + " Multiple campuses (e.g. Paralakhemundi, Bhubaneswar) - confirm which campus to list."),
        _draft("C.V. Raman Global University", "CGU", "Private University", "Odisha", "Bhubaneswar",
               "https://cgu-odisha.ac.in", "Private university in Bhubaneswar, Odisha."),
        _draft("Adamas University", "Adamas", "Private University", "West Bengal", "Kolkata (Barasat)",
               "https://adamasuniversity.ac.in", "Private university near Kolkata, West Bengal."),
        _draft("Lovely Professional University", "LPU", "Private University", "Punjab", "Phagwara",
               "https://www.lpu.in", "Private university in Phagwara, Punjab."),
        _draft("Chandigarh University", "CU", "Private University", "Punjab", "Mohali (Gharuan)",
               "https://www.cuchd.in", "Private university in Gharuan, Mohali, Punjab."),
    ],
}

SHEETS = [
    ("Universities", UNIVERSITIES, "One row per university / college."),
    ("Courses Offered", COURSES, "One row for EVERY course at EVERY university."),
    ("Important Dates", DATES, "Optional - admission dates per university."),
    ("Scholarships", SCHOLARSHIPS, "Optional - scholarships per university."),
    ("FAQs", FAQS, "Optional - 5 to 10 FAQs per university."),
]


README_LINES = [
    ("title", "College Suggester - University Data Template"),
    ("sub", "Version 1.0 · September 2026 · Fill in English only (Hindi, Bengali and Odia are added later in the admin panel)"),
    ("h", "What is this file for?"),
    ("p", "This file collects the information shown on the website for our first ~100 colleges: university search and "
          "filters, university pages, compare colleges, fees, and 'Find College Based on Your Percentage'. "
          "The website team imports this file directly, so please follow the format."),
    ("h", "How to fill it - in this order"),
    ("p", "1.  Universities - one row per university / college."),
    ("p", "2.  Courses Offered - one row for EVERY course at EVERY university "
          "(e.g. 'KIIT - B.Tech CSE' is one row, 'KIIT - MBA' is another). Pick the University Name from the dropdown."),
    ("p", "3.  Important Dates, Scholarships, FAQs - optional but recommended (they make university pages rank better on Google)."),
    ("p", "4.  Not sure what a column means? Hover over the column heading, or see the 'Field Guide' sheet."),
    ("h", "Colours"),
    ("req", "Orange heading = REQUIRED. A row can't be imported without these."),
    ("opt", "Blue heading = optional. Fill it if the information is officially available."),
    ("ex", "Grey italic row 2 = EXAMPLE only (a made-up university marked '(EXAMPLE ROW)'). You can leave it - "
           "the import ignores it. Start your own data from row 3."),
    ("pre", "Yellow rows = 10 universities already added by the website team as HIDDEN (not shown to students). "
            "Only name, type, location and website are filled. Please verify them, complete the orange columns "
            "and the Courses sheet, then change 'Show on website?' to 'Yes - Live'. You can also delete or replace "
            "any of them - later everything can be edited, shown, hidden or archived from the admin panel."),
    ("h", "'Show on website?' - what it means"),
    ("p", "•  No - Hidden = saved in the admin panel but NOT shown to students. Use it for incomplete or unverified rows."),
    ("p", "•  Yes - Live = shown on the website to everyone. All orange columns must be filled and verified first."),
    ("p", "•  You can change this any time later in the admin panel - no need to send the file again."),
    ("h", "Golden rules"),
    ("p", "✔  Only official, verified information - from the university's website, brochure or admission notice. "
          "Paste that link in 'Data Source URL'. If you're not sure, LEAVE IT BLANK. Never guess - wrong fees or "
          "eligibility damage student trust (and the client's rule is: no fake data)."),
    ("p", "✔  Fees in full rupees as numbers:  1400000   (not '14 Lakh', not 'Rs 14,00,000')."),
    ("p", "✔  Percentages as numbers 0-100 without the % sign:  60"),
    ("p", "✔  Salary packages in lakh per annum (LPA):  6.5"),
    ("p", "✔  Dates as DD-MM-YYYY:  31-05-2027"),
    ("p", "✔  Several values in one cell? Separate them with a semicolon ;   e.g.  UGC; AICTE; NBA"),
    ("p", "✔  Always pick University Name from the dropdown in the other sheets, so the names match exactly."),
    ("p", "✔  'Without Donation' / Direct Admission: mark Yes ONLY if it is officially and legally true, and add a proof link."),
    ("p", "✔  'Minimum Qualifying %' in Courses Offered is very important - it powers the percentage finder on the homepage."),
    ("h", "Images - send separately"),
    ("p", "•  One folder per university, named with its Short Name (e.g. 'KIIT')."),
    ("p", "•  Logo: PNG or SVG, transparent background if possible."),
    ("p", "•  3-6 campus photos: JPG, landscape, at least 1200 px wide (campus, hostel, labs, library)."),
    ("p", "•  Only images you're allowed to use (official media kit or your own photos)."),
    ("p", "•  Write the file names in the Universities sheet (Logo File Name / Campus Image File Names)."),
    ("h", "Work in batches"),
    ("p", "Fill the 20 most important universities completely first (all orange columns + courses) and send them. "
          "We'll import and show you how they look on the website, then continue with the next batches."),
    ("h", "Questions?"),
    ("p", "Contact the College Suggester website team."),
]


def main():
    wb = Workbook()
    build_readme(wb, README_LINES)
    for title, cols, _ in SHEETS:
        build_data_sheet(wb, title, cols, MAX_ROW, prefill=PREFILL.get(title, []))
    build_field_guide(wb, SHEETS)
    LISTS_SHEET.build_sheet(wb)
    wb["Universities"].sheet_properties.tabColor = "F59E0B"
    wb["Courses Offered"].sheet_properties.tabColor = "F59E0B"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    wb.save(OUT)
    print(f"Saved {OUT}")


if __name__ == "__main__":
    main()

