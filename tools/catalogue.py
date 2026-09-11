"""Master lists shared by every Excel template (and later the database seed data).

Keep these in one place so the University and Lead templates can never disagree.
"""

STATES_AND_UTS = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
    "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
    "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan",
    "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
    "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
]

COURSE_CATEGORIES = [
    "Engineering", "Management", "Computer Applications", "Medical", "Law", "Design",
    "Hotel Management", "Agriculture", "Other",
]

COURSES = [
    "B.Tech - Computer Science (CSE)", "B.Tech - AI & ML", "B.Tech - Data Science",
    "B.Tech - Cyber Security", "B.Tech - Electronics & Communication (ECE)", "B.Tech - Mechanical",
    "B.Tech - Civil", "B.Tech - Electrical (EE)", "M.Tech",
    "BBA", "MBA", "BCA", "MCA",
    "MBBS", "BDS", "B.Pharm", "D.Pharm", "B.Sc Nursing", "GNM", "BPT (Physiotherapy)",
    "B.V.Sc & A.H. (Veterinary)",
    "BA LLB", "BBA LLB", "LLB", "LLM", "B.Des", "M.Des",
    "BHM (Hotel Management)", "B.Sc Agriculture",
    "B.Sc", "B.Com", "BA", "M.Sc", "M.Com", "MA", "PhD",
]

ENTRANCE_EXAMS = [
    "JEE Main", "JEE Advanced", "CUET-UG", "CUET-PG", "NEET-UG", "NEET-PG", "CAT", "MAT", "XAT",
    "CMAT", "GMAT", "OJEE", "WBJEE", "KIITEE", "SAAT", "VITEEE", "SRMJEEE", "MHT-CET", "KCET",
    "COMEDK", "BITSAT", "CLAT", "AILET", "NATA", "NID DAT", "UCEED", "NCHM JEE",
    "University's own test", "Merit-based (12th marks)",
]

# Same ranges are used by the website forms (editable later in admin settings).
BUDGET_RANGES = [
    "Below ₹2 Lakh", "₹2-5 Lakh", "₹5-10 Lakh", "₹10-15 Lakh", "₹15-20 Lakh", "Above ₹20 Lakh",
]

# Channels an admin can pick for imported leads (subset of leads.source_channel).
IMPORT_SOURCES = ["Instagram", "Facebook", "Google", "YouTube", "Referral", "Walk-in", "Phone call", "Other"]

CLASS_QUALIFICATIONS = [
    "Class 10", "Class 11", "Class 12 (appearing)", "Class 12 (passed)", "Diploma", "Graduate",
    "Postgraduate", "Other",
]
