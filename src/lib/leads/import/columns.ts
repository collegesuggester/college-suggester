/**
 * Which column of a sheet is which lead field (LEAD-08a).
 *
 * The Lead Import Template's own headings match exactly. A sheet from an ad
 * vendor or a Google Form has its own wording ("Full Name", "Contact No.",
 * "Phone number"…): common ones are recognised here, and the admin only
 * matches the columns that stay unknown. Pure, so it is unit-tested.
 */

export const LEAD_FIELDS = [
  "name",
  "phone",
  "whatsapp",
  "email",
  "classQualification",
  "course",
  "percentage",
  "entranceExam",
  "city",
  "state",
  "budget",
  "source",
  "campaign",
  "enquiryDate",
  "remarks",
] as const;

export type LeadField = (typeof LEAD_FIELDS)[number];

/** What the admin sees beside each match. */
export const LEAD_FIELD_LABELS: Record<LeadField, string> = {
  name: "Student name",
  phone: "Mobile number",
  whatsapp: "WhatsApp number",
  email: "Email",
  classQualification: "Class / qualification",
  course: "Course interested in",
  percentage: "12th %",
  entranceExam: "Entrance exam",
  city: "Preferred city",
  state: "Preferred state",
  budget: "Budget",
  source: "Source",
  campaign: "Campaign",
  enquiryDate: "Enquiry date",
  remarks: "Remarks",
};

/** Only these two must be found: a lead needs a name and a number. */
export const REQUIRED_FIELDS: readonly LeadField[] = ["name", "phone"];

/** Lower-case letters and digits only: "Contact No." → "contactno". */
export function normaliseHeading(value: unknown): string {
  return typeof value === "string"
    ? value
        .normalize("NFKC")
        .toLowerCase()
        .replace(/\*/g, "")
        .replace(/[^a-z0-9]+/g, "")
    : "";
}

const SYNONYMS: Record<LeadField, string[]> = {
  name: [
    "studentname",
    "name",
    "fullname",
    "candidatename",
    "leadname",
    "customername",
    "firstname",
    "yourname",
  ],
  phone: [
    "mobilenumber",
    "mobile",
    "mobileno",
    "phone",
    "phonenumber",
    "phoneno",
    "contactnumber",
    "contactno",
    "contact",
    "cellphone",
    "mobilephone",
    "phonenumber1",
  ],
  whatsapp: ["whatsappnumber", "whatsapp", "whatsappno", "whatsappphone"],
  email: ["email", "emailid", "emailaddress", "mail"],
  classQualification: [
    "classqualification",
    "class",
    "qualification",
    "currentclass",
    "currentqualification",
    "education",
    "classstudying",
  ],
  course: [
    "courseinterested",
    "course",
    "coursename",
    "courseinterestedin",
    "interestedcourse",
    "coursepreferred",
    "programme",
    "program",
    "stream",
  ],
  percentage: [
    "12thpercentage",
    "12thpercent",
    "12th",
    "percentage",
    "percent",
    "marks",
    "class12percentage",
    "12thmarks",
  ],
  entranceExam: ["entranceexam", "exam", "entrance", "examtaken", "jeescore"],
  city: ["preferredcity", "city", "location", "town", "district"],
  state: ["preferredstate", "state"],
  budget: ["budget", "feebudget", "budgetrange", "yourbudget"],
  source: ["source", "leadsource", "channel", "platform", "utmsource"],
  campaign: ["campaign", "campaignname", "adname", "adcampaign", "utmcampaign"],
  enquiryDate: [
    "enquirydate",
    "inquirydate",
    "date",
    "createdtime",
    "createdon",
    "submittedon",
    "leaddate",
    "timestamp",
  ],
  remarks: ["remarks", "remark", "notes", "note", "comments", "comment"],
};

/** field → the column index it was found in (null = not found). */
export type ColumnMapping = Record<LeadField, number | null>;

export const EMPTY_MAPPING: ColumnMapping = Object.fromEntries(
  LEAD_FIELDS.map((field) => [field, null]),
) as ColumnMapping;

/**
 * Finds each field's column from the header row. A column is used for one
 * field only, and the first matching column wins, so two columns that both
 * look like a phone number don't fight over it.
 */
export function detectMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = { ...EMPTY_MAPPING };
  const used = new Set<number>();
  const normalised = headers.map(normaliseHeading);

  for (const field of LEAD_FIELDS) {
    const index = normalised.findIndex(
      (heading, column) =>
        !used.has(column) &&
        heading !== "" &&
        SYNONYMS[field].includes(heading),
    );
    if (index >= 0) {
      mapping[field] = index;
      used.add(index);
    }
  }
  return mapping;
}

/** Columns no field claimed, for the admin to match by hand or ignore. */
export function unmatchedColumns(
  headers: string[],
  mapping: ColumnMapping,
): { index: number; heading: string }[] {
  const used = new Set(
    Object.values(mapping).filter((value): value is number => value !== null),
  );
  return headers
    .map((heading, index) => ({ index, heading }))
    .filter(({ index, heading }) => !used.has(index) && heading.trim() !== "");
}

/** Which required fields still have no column. */
export function missingRequired(mapping: ColumnMapping): LeadField[] {
  return REQUIRED_FIELDS.filter((field) => mapping[field] === null);
}

/** A mapping read back from stored JSON: anything unusable becomes "not found". */
export function readMapping(
  value: unknown,
  columnCount: number,
): ColumnMapping {
  const source =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const mapping: ColumnMapping = { ...EMPTY_MAPPING };
  for (const field of LEAD_FIELDS) {
    const index = source[field];
    mapping[field] =
      typeof index === "number" &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < columnCount
        ? index
        : null;
  }
  return mapping;
}
