/**
 * The University Data Template, as the importer reads it
 * (tools/build_university_template.py builds the file; docs/templates/).
 *
 * Column names are the template's headings without the " *" that marks a
 * required column. Dropdown words ("Private University", "Boys & Girls")
 * are turned into the values the database uses. Pure, so every mapping is
 * unit-tested — and a test reads the real template file to check that its
 * headings still match these.
 */

import { UNIVERSITY_TYPE_BY_LABEL } from "../university-type";

export const SHEETS = {
  universities: "Universities",
  courses: "Courses Offered",
  dates: "Important Dates",
  scholarships: "Scholarships",
  faqs: "FAQs",
} as const;

export type SheetKey = keyof typeof SHEETS;

/** Every heading the importer needs, per sheet. */
export const COLUMNS = {
  universities: {
    name: "University Name",
    show: "Show on website?",
    shortName: "Short / Popular Name",
    type: "University Type",
    establishedYear: "Established Year",
    state: "State",
    city: "City",
    address: "Full Address",
    pincode: "Pincode",
    websiteUrl: "Official Website",
    approvals: "Approvals / Recognitions",
    naacGrade: "NAAC Grade",
    nirfRank: "NIRF Rank",
    nirfCategory: "NIRF Category",
    nirfYear: "NIRF Year",
    otherRankings: "Other Rankings / Awards",
    campusAcres: "Campus Size (acres)",
    hostel: "Hostel Available",
    hostelFeeMin: "Hostel Fee per Year - Min (Rs)",
    hostelFeeMax: "Hostel Fee per Year - Max (Rs)",
    admissionStatus: "Admission Status",
    overviewShort: "Short Overview",
    about: "Detailed About",
    highlights: "Key Highlights",
    facilities: "Facilities",
    placementYear: "Placement Year",
    placementPercent: "Placement %",
    highestPackageLpa: "Highest Package (LPA)",
    averagePackageLpa: "Average Package (LPA)",
    medianPackageLpa: "Median Package (LPA)",
    topRecruiters: "Top Recruiters",
    admissionProcess: "Admission Process",
    withoutDonationClaim:
      "'Without Donation' / Direct Admission claim allowed?",
    claimProofUrl: "Proof for the claim",
    showOnHomepage: "Show on Homepage 'Popular Universities'?",
    logoFile: "Logo File Name",
    imageFiles: "Campus Image File Names",
    dataSourceUrls: "Data Source URL(s)",
    lastVerifiedOn: "Last Verified On",
    verifiedBy: "Verified By",
    adminNotes: "Notes for Admin",
  },
  courses: {
    university: "University Name",
    course: "Course",
    specialisation: "Specialisation / Branch",
    durationYears: "Duration (Years)",
    mode: "Mode",
    totalFee: "Total Course Fee (Rs)",
    feePerYear: "Fee per Year (Rs)",
    feeNotes: "Fee Notes",
    eligibilityText: "Eligibility",
    minPercentGeneral: "Minimum Qualifying % (General)",
    minPercentReserved: "Minimum % (Reserved Categories)",
    requiredSubjects: "Required Subjects",
    exams: "Entrance Exams Accepted",
    directAdmission: "Direct Admission Available?",
    seats: "Total Seats",
    applicationFee: "Application Fee (Rs)",
    admissionStatus: "Admission Status",
    applicationLastDate: "Application Last Date",
    placementPercent: "Course Placement %",
    averagePackageLpa: "Course Average Package (LPA)",
    isPopular: "Popular course at this university?",
    dataSourceUrl: "Data Source URL",
    lastVerifiedOn: "Last Verified On",
  },
  dates: {
    university: "University Name",
    event: "Event",
    course: "Course (blank = all courses)",
    date: "Date",
    isTentative: "Tentative?",
    notes: "Notes",
    sourceUrl: "Source URL",
  },
  scholarships: {
    university: "University Name",
    name: "Scholarship Name",
    criteria: "Who Can Get It",
    benefit: "Benefit",
    applicableCourses: "Applicable Courses",
    howToApply: "How to Apply",
    sourceUrl: "Source URL",
  },
  faqs: {
    university: "University Name",
    question: "Question",
    answer: "Answer",
  },
} as const;

/**
 * Required for a row that goes live. A Hidden row may be incomplete — the
 * template says so ("use it for incomplete or unverified rows") — and only
 * needs enough to be found again. These are the template's orange columns.
 */
export const REQUIRED_WHEN_LIVE = {
  universities: [
    "hostel",
    "admissionStatus",
    "overviewShort",
    "withoutDonationClaim",
    "dataSourceUrls",
    "lastVerifiedOn",
    "verifiedBy",
  ],
  courses: [
    "eligibilityText",
    "minPercentGeneral",
    "dataSourceUrl",
    "lastVerifiedOn",
  ],
} as const;

/** The example row every sheet starts with; never imported. */
export const EXAMPLE_MARKER = "(EXAMPLE ROW)";

/** "University Name *" → "University Name". */
export function normaliseHeading(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/\s*\*\s*$/, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";
}

/** The key used to match names: case and spacing don't matter. */
export function nameKey(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

function fromLabels<T>(labels: Record<string, T>) {
  const byKey = new Map(
    Object.entries(labels).map(([label, value]) => [nameKey(label), value]),
  );
  return (text: string): T | undefined => byKey.get(nameKey(text));
}

export const universityTypeFrom = fromLabels(UNIVERSITY_TYPE_BY_LABEL);

export const visibilityFrom = fromLabels({
  "Yes - Live": "live",
  "No - Hidden": "hidden",
} as const);

export const naacGradeFrom = fromLabels({
  "A++": "a_plus_plus",
  "A+": "a_plus",
  A: "a",
  "B++": "b_plus_plus",
  "B+": "b_plus",
  B: "b",
  C: "c",
  "Not accredited": "not_accredited",
} as const);

export const hostelFrom = fromLabels({
  "Boys & Girls": "both",
  "Boys and Girls": "both",
  "Boys only": "boys",
  "Girls only": "girls",
  "No hostel": "none",
} as const);

export const admissionStatusFrom = fromLabels({
  Open: "open",
  "Opening Soon": "opening_soon",
  "Closing Soon": "closing_soon",
  Closed: "closed",
} as const);

export const modeFrom = fromLabels({
  "Full-time": "full_time",
  "Full time": "full_time",
  "Part-time": "part_time",
  "Part time": "part_time",
  Online: "online",
  Distance: "distance",
} as const);

export const yesNoFrom = fromLabels({ Yes: true, No: false } as const);

export const directAdmissionFrom = fromLabels({
  Yes: "yes",
  No: "no",
  "Not sure": "not_sure",
} as const);

export const dateEventFrom = fromLabels({
  "Application Start": "application_start",
  "Application Last Date": "application_last_date",
  "Entrance Exam": "entrance_exam",
  Result: "result",
  "Counselling / Seat Allotment": "counselling",
  Counselling: "counselling",
  "Fee Payment Last Date": "fee_last_date",
  "Classes Start": "classes_start",
  Other: "other",
} as const);

/** "UGC; AICTE;; NAAC" → ["UGC", "AICTE", "NAAC"]. */
export function splitList(text: string): string[] {
  return text
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * A cell as text, the way a person typed it: numbers without ".0" noise
 * (a PIN code arrives as the number 751024), dates as "2027-05-31".
 */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ""
      : value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value).trim();
}

/**
 * A date cell: a real Excel date, or text as the template asks for
 * ("31-05-2027"), or "31/05/2027", or "2027-05-31". Anything else is
 * returned as typed, so the form rules report it.
 */
export function dateText(value: unknown): string {
  if (value instanceof Date) return cellText(value);
  const text = cellText(value);
  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  if (dayFirst) {
    const [, day, month, year] = dayFirst;
    return `${year}-${month!.padStart(2, "0")}-${day!.padStart(2, "0")}`;
  }
  return text;
}
