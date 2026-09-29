import { z } from "@/lib/zod";

import { slugify } from "@/lib/slug";

import { UNIVERSITY_TYPE_BY_LABEL } from "./university-type";

/**
 * The admin "University details" form (ADM-02, ADM-07).
 *
 * The facts every page, card and filter is built from, plus the English text.
 * The admin panel is English-only, so messages are sentences, not codes. The
 * limits mirror the database's CHECK constraints, so a bad value is caught
 * here with a clear message instead of failing on save. Pure, so every rule
 * is unit-tested.
 */

export const UNIVERSITY_TYPES = [
  "private",
  "deemed",
  "state_public",
  "central",
  "ini",
  "autonomous_college",
  "affiliated_college",
  "standalone",
] as const;

/** The same wording as the University Data Template's dropdown. */
export const UNIVERSITY_TYPE_LABELS = Object.fromEntries(
  Object.entries(UNIVERSITY_TYPE_BY_LABEL).map(([label, type]) => [
    type,
    label,
  ]),
) as Record<(typeof UNIVERSITY_TYPES)[number], string>;

export const NAAC_GRADES = [
  "a_plus_plus",
  "a_plus",
  "a",
  "b_plus_plus",
  "b_plus",
  "b",
  "c",
  "not_accredited",
] as const;

export const NAAC_GRADE_LABELS: Record<(typeof NAAC_GRADES)[number], string> = {
  a_plus_plus: "A++",
  a_plus: "A+",
  a: "A",
  b_plus_plus: "B++",
  b_plus: "B+",
  b: "B",
  c: "C",
  not_accredited: "Not accredited",
};

export const HOSTEL_TYPES = ["both", "boys", "girls", "none"] as const;

export const HOSTEL_LABELS: Record<(typeof HOSTEL_TYPES)[number], string> = {
  both: "Boys and girls",
  boys: "Boys only",
  girls: "Girls only",
  none: "No hostel",
};

export const ADMISSION_STATUSES = [
  "open",
  "opening_soon",
  "closing_soon",
  "closed",
] as const;

export const ADMISSION_STATUS_LABELS: Record<
  (typeof ADMISSION_STATUSES)[number],
  string
> = {
  open: "Open",
  opening_soon: "Opening soon",
  closing_soon: "Closing soon",
  closed: "Closed",
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A real site has a dot in its name: "kiit.ac.in", not "kiit". */
const WEB_HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const THIS_YEAR = new Date().getFullYear();

/** Today's date in India, "2026-09-18" — the editors' calendar, not UTC's. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** "" and whitespace are "not filled in". */
function blankToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value ?? undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

const requiredText = (label: string, min: number, max: number) =>
  z
    .string(`${label} is required.`)
    .trim()
    .min(min, `${label} is required.`)
    .max(max, `${label} can be at most ${max} characters.`);

const optionalText = (label: string, max: number) =>
  z
    .preprocess(
      blankToUndefined,
      z
        .string()
        .max(max, `${label} can be at most ${max} characters.`)
        .optional(),
    )
    .transform((value) => value ?? null);

/** Accepts "1,20,000" and "₹ 120000" as well as "120000". */
const optionalNumber = (
  label: string,
  { min, max, whole = false }: { min: number; max: number; whole?: boolean },
) =>
  z
    .preprocess(
      (value) => {
        const text = blankToUndefined(value);
        if (typeof text !== "string") return text;
        const cleaned = text.replace(/[₹,\s]/g, "");
        return cleaned === "" ? undefined : Number(cleaned);
      },
      z
        .number(`${label} must be a number.`)
        .refine(Number.isFinite, `${label} must be a number.`)
        .refine(
          (n) => !whole || Number.isInteger(n),
          `${label} must be a whole number.`,
        )
        .refine((n) => n >= min, `${label} can't be less than ${min}.`)
        .refine((n) => n <= max, `${label} can't be more than ${max}.`)
        .optional(),
    )
    .transform((value) => value ?? null);

const optionalChoice = <T extends string>(
  label: string,
  allowed: readonly T[],
) =>
  z
    .preprocess(
      blankToUndefined,
      z.enum(allowed, `Choose a valid ${label.toLowerCase()}.`).optional(),
    )
    .transform((value) => value ?? null);

/** One item per line; blank lines and repeats dropped, order kept. */
const lines = (label: string, maxItems: number, maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string"
        ? [
            ...new Set(
              value
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean),
            ),
          ]
        : [],
    z
      .array(
        z
          .string()
          .max(
            maxLength,
            `Each line of ${label.toLowerCase()} can be at most ${maxLength} characters.`,
          ),
      )
      .max(maxItems, `${label} can have at most ${maxItems} lines.`),
  );

/** A web address; "www.x.edu.in" is accepted and given https://. */
function withScheme(value: unknown): unknown {
  const text = blankToUndefined(value);
  if (typeof text !== "string") return text;
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
}

const webAddress = (label: string) =>
  z.preprocess(
    withScheme,
    z
      .url({
        protocol: /^https?$/,
        hostname: WEB_HOST,
        error: `${label} must be a web address, like https://www.example.ac.in.`,
      })
      .max(300, `${label} is too long.`),
  );

const checkbox = z.preprocess(
  (value) => value === true || value === "on" || value === "true",
  z.boolean(),
);

export const universitySchema = z
  .object({
    name: requiredText("Name", 3, 200),
    shortName: optionalText("Short name", 60),
    /** The brand this campus belongs to; blank = stands alone. */
    campusGroup: optionalText("Campus group", 100),
    /** Blank = made from the name and city. */
    slug: z
      .preprocess((value) => {
        const text = blankToUndefined(value);
        return typeof text === "string" ? slugify(text) || text : text;
      }, z.string().max(120, "The web address can be at most 120 characters.").regex(SLUG, "The web address can only use English letters, numbers and hyphens.").optional())
      .transform((value) => value ?? null),
    type: z.enum(UNIVERSITY_TYPES, "Choose the type of institution."),
    establishedYear: optionalNumber("Year established", {
      min: 1800,
      max: THIS_YEAR,
      whole: true,
    }),

    stateSlug: z
      .string("Choose a state.")
      .trim()
      .regex(SLUG, "Choose a state."),
    city: requiredText("City", 2, 80),
    address: optionalText("Address", 300),
    pincode: z
      .preprocess(
        (value) => {
          const text = blankToUndefined(value);
          return typeof text === "string" ? text.replace(/\s/g, "") : text;
        },
        z
          .string()
          .regex(/^[1-9][0-9]{5}$/, "PIN code must be 6 digits.")
          .optional(),
      )
      .transform((value) => value ?? null),
    websiteUrl: webAddress("Official website"),

    approvals: lines("Approvals", 20, 60),
    naacGrade: optionalChoice("NAAC grade", NAAC_GRADES),
    nirfRank: optionalNumber("NIRF rank", { min: 1, max: 5000, whole: true }),
    nirfCategory: optionalText("NIRF category", 60),
    nirfYear: optionalNumber("NIRF year", {
      min: 2016,
      max: THIS_YEAR,
      whole: true,
    }),
    campusAcres: optionalNumber("Campus size", { min: 0, max: 999_999 }),

    hostel: optionalChoice("Hostel", HOSTEL_TYPES),
    hostelFeeMin: optionalNumber("Lowest hostel fee", {
      min: 0,
      max: 10_000_000,
      whole: true,
    }),
    hostelFeeMax: optionalNumber("Highest hostel fee", {
      min: 0,
      max: 10_000_000,
      whole: true,
    }),
    admissionStatus: optionalChoice("Admission status", ADMISSION_STATUSES),

    placementYear: optionalNumber("Placement year", {
      min: 2000,
      max: THIS_YEAR,
      whole: true,
    }),
    placementPercent: optionalNumber("Students placed", { min: 0, max: 100 }),
    placementLevel: optionalNumber("Placement level", {
      min: 1,
      max: 5,
      whole: true,
    }),
    highestPackageLpa: optionalNumber("Highest package", {
      min: 0,
      max: 9999,
    }),
    averagePackageLpa: optionalNumber("Average package", {
      min: 0,
      max: 9999,
    }),
    medianPackageLpa: optionalNumber("Median package", { min: 0, max: 9999 }),
    topRecruiters: lines("Top recruiters", 40, 80),

    withoutDonationClaim: checkbox,
    claimProofUrl: z
      .preprocess(
        (value) =>
          blankToUndefined(value) === undefined ? undefined : withScheme(value),
        z
          .url({
            protocol: /^https?$/,
            hostname: WEB_HOST,
            error: "Proof must be a web address.",
          })
          .max(300)
          .optional(),
      )
      .transform((value) => value ?? null),

    dataSourceUrls: lines("Sources", 10, 300).pipe(
      z.array(
        z.url({
          protocol: /^https?$/,
          hostname: WEB_HOST,
          error: "Each source must be a full web address, starting https://.",
        }),
      ),
    ),
    lastVerifiedOn: z
      .preprocess(
        blankToUndefined,
        z.iso
          .date("Last verified must be a date.")
          .refine(
            (value) => value <= todayInIndia(),
            "Last verified can't be in the future.",
          )
          .optional(),
      )
      .transform((value) => value ?? null),
    verifiedBy: optionalText("Verified by", 80),
    adminNotes: optionalText("Notes", 2000),

    // English text. Hindi, Bengali and Odia come later, with auto-translate.
    overviewShort: optionalText("Short overview", 300),
    about: optionalText("About", 5000),
    highlights: lines("Highlights", 12, 200),
    facilities: lines("Facilities", 30, 80),
    admissionProcess: optionalText("Admission process", 3000),
    otherRankings: optionalText("Other rankings", 500),
    seoTitle: optionalText("Search title", 70),
    seoDescription: optionalText("Search description", 170),
  })
  .superRefine((values, ctx) => {
    if (
      values.hostelFeeMin !== null &&
      values.hostelFeeMax !== null &&
      values.hostelFeeMin > values.hostelFeeMax
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["hostelFeeMax"],
        message: "Highest hostel fee can't be less than the lowest.",
      });
    }
    // Compliance (PLAN-03): a "without donation" claim needs proof.
    if (values.withoutDonationClaim && !values.claimProofUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["claimProofUrl"],
        message: 'Add a link to the proof before claiming "without donation".',
      });
    }
  });

export type UniversityValues = z.output<typeof universitySchema>;
export type UniversityField = keyof z.input<typeof universitySchema>;
export type UniversityErrors = Partial<Record<UniversityField, string>>;

export type UniversityParseResult =
  | { ok: true; values: UniversityValues }
  | { ok: false; errors: UniversityErrors };

export function parseUniversity(input: unknown): UniversityParseResult {
  const result = universitySchema.safeParse(input);
  if (result.success) return { ok: true, values: result.data };

  const errors: UniversityErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as UniversityField] = issue.message;
    }
  }
  return { ok: false, errors };
}

/** Before a college is shown to students, someone must have checked it. */
export type LiveCheck = {
  lastVerifiedOn: Date | string | null;
  dataSourceUrls: string[];
  archivedAt: Date | string | null;
};

/**
 * What stops a university going Live, in words an editor can act on. Empty
 * means it can go live. No guessed data reaches students (ADM-10): a college
 * needs a verification date and at least one source.
 */
export function liveBlockers(university: LiveCheck): string[] {
  const blockers: string[] = [];
  if (university.archivedAt) {
    blockers.push("It is archived. Restore it first.");
  }
  if (!university.lastVerifiedOn) {
    blockers.push(
      'Add the date the details were last verified ("Last verified").',
    );
  }
  if (university.dataSourceUrls.length === 0) {
    blockers.push("Add at least one source link the details came from.");
  }
  return blockers;
}
