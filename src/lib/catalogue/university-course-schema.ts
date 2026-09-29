import { z } from "@/lib/zod";

import { ADMISSION_STATUSES, todayInIndia } from "./university-schema";

/**
 * One course at one university, with its fees (ADM-02, "Courses & Fees").
 *
 * These rows power the fee filter, the cards, compare and the percentage
 * finder, so they are the numbers students act on. The limits mirror the
 * database's CHECK constraints; messages are for the English-only admin.
 * Pure, so every rule is unit-tested.
 */

export const STUDY_MODES = [
  "full_time",
  "part_time",
  "online",
  "distance",
] as const;

export const STUDY_MODE_LABELS: Record<(typeof STUDY_MODES)[number], string> = {
  full_time: "Full time",
  part_time: "Part time",
  online: "Online",
  distance: "Distance",
};

export const DIRECT_ADMISSION = ["no", "yes", "not_sure"] as const;

export const DIRECT_ADMISSION_LABELS: Record<
  (typeof DIRECT_ADMISSION)[number],
  string
> = {
  no: "No",
  yes: "Yes",
  not_sure: "Not sure",
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WEB_HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function blankToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value ?? undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** "1,20,000" and "₹ 1,20,000" read as 120000. */
function toNumber(value: unknown): unknown {
  const text = blankToUndefined(value);
  if (typeof text !== "string") return text;
  const cleaned = text.replace(/[₹,\s]/g, "");
  return cleaned === "" ? undefined : Number(cleaned);
}

const numberRule = (
  label: string,
  { min, max, whole }: { min: number; max: number; whole: boolean },
) =>
  z
    .number({
      error: (issue) =>
        issue.input === undefined
          ? `${label} is required.`
          : `${label} must be a number.`,
    })
    .refine(Number.isFinite, `${label} must be a number.`)
    .refine(
      (n) => !whole || Number.isInteger(n),
      `${label} must be a whole number.`,
    )
    .refine((n) => n >= min, `${label} can't be less than ${min}.`)
    .refine((n) => n <= max, `${label} can't be more than ${max}.`);

const optionalNumber = (
  label: string,
  limits: { min: number; max: number; whole: boolean },
) =>
  z
    .preprocess(toNumber, numberRule(label, limits).optional())
    .transform((value) => value ?? null);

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

const optionalDate = (label: string) =>
  z
    .preprocess(
      blankToUndefined,
      z.iso.date(`${label} must be a date.`).optional(),
    )
    .transform((value) => value ?? null);

const MAX_FEE = 100_000_000; // ₹10 crore: far above any real course

export const universityCourseSchema = z
  .object({
    courseSlug: z
      .string("Choose the course.")
      .trim()
      .regex(SLUG, "Choose the course."),
    specialisation: z.preprocess(
      (value) => (typeof value === "string" ? value.trim() : ""),
      z.string().max(120, "Specialisation can be at most 120 characters."),
    ),
    durationYears: z.preprocess(
      toNumber,
      z
        .number({
          error: (issue) =>
            issue.input === undefined
              ? "Duration is required."
              : "Duration must be a number.",
        })
        .refine(Number.isFinite, "Duration must be a number.")
        .refine((n) => n > 0, "Duration must be more than 0 years.")
        .refine((n) => n <= 10, "Duration can't be more than 10 years.")
        .refine(
          (n) => Number.isInteger(n * 2),
          "Duration goes in half years: 1, 1.5, 2…",
        ),
    ),
    mode: z.enum(STUDY_MODES, "Choose how it is taught."),

    totalFee: z.preprocess(
      toNumber,
      numberRule("Total fee", { min: 0, max: MAX_FEE, whole: true }),
    ),
    totalFeeMax: optionalNumber("Highest total fee", {
      min: 0,
      max: MAX_FEE,
      whole: true,
    }),
    feeIsStartingFrom: z.preprocess(
      (value) => value === true || value === "on" || value === "true",
      z.boolean(),
    ),
    feePerYear: optionalNumber("Fee per year", {
      min: 0,
      max: MAX_FEE,
      whole: true,
    }),
    applicationFee: optionalNumber("Application fee", {
      min: 0,
      max: 1_000_000,
      whole: true,
    }),

    minPercentGeneral: optionalNumber("Minimum % (general)", {
      min: 0,
      max: 100,
      whole: false,
    }),
    minPercentReserved: optionalNumber("Minimum % (reserved)", {
      min: 0,
      max: 100,
      whole: false,
    }),
    requiredSubjects: optionalText("Required subjects", 200),
    directAdmission: z.enum(DIRECT_ADMISSION, "Choose an option."),
    seats: optionalNumber("Seats", { min: 0, max: 100_000, whole: true }),

    /** Blank = same as the university. */
    admissionStatus: z
      .preprocess(
        blankToUndefined,
        z.enum(ADMISSION_STATUSES, "Choose a valid status.").optional(),
      )
      .transform((value) => value ?? null),
    applicationLastDate: optionalDate("Last date to apply"),

    placementPercent: optionalNumber("Students placed", {
      min: 0,
      max: 100,
      whole: false,
    }),
    averagePackageLpa: optionalNumber("Average package", {
      min: 0,
      max: 9999,
      whole: false,
    }),
    isPopular: z.preprocess(
      (value) => value === true || value === "on" || value === "true",
      z.boolean(),
    ),
    /** Entrance exam slugs, from checkboxes. */
    exams: z
      .preprocess(
        (value) =>
          typeof value === "string"
            ? [value]
            : Array.isArray(value)
              ? value
              : [],
        z.array(z.string().regex(SLUG, "Choose valid exams.")).max(10),
      )
      .transform((value) => [...new Set(value)]),

    dataSourceUrl: z
      .preprocess(
        (value) => {
          const text = blankToUndefined(value);
          if (typeof text !== "string") return text;
          return /^https?:\/\//i.test(text) ? text : `https://${text}`;
        },
        z
          .url({
            protocol: /^https?$/,
            hostname: WEB_HOST,
            error:
              "Source must be a web address, like https://www.example.ac.in/fees.",
          })
          .max(300)
          .optional(),
      )
      .transform((value) => value ?? null),
    lastVerifiedOn: z
      .preprocess(
        blankToUndefined,
        z.iso
          .date("Checked on must be a date.")
          .refine(
            (value) => value <= todayInIndia(),
            "Checked on can't be in the future.",
          )
          .optional(),
      )
      .transform((value) => value ?? null),

    // English text; the other languages come with auto-translate.
    eligibilityText: optionalText("Eligibility", 1000),
    feeNotes: optionalText("Fee notes", 500),
  })
  .superRefine((values, ctx) => {
    if (
      values.minPercentGeneral !== null &&
      values.minPercentReserved !== null &&
      values.minPercentReserved > values.minPercentGeneral
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["minPercentReserved"],
        message:
          "The reserved-category minimum can't be above the general one.",
      });
    }
    if (values.totalFeeMax !== null && values.totalFeeMax < values.totalFee) {
      ctx.addIssue({
        code: "custom",
        path: ["totalFeeMax"],
        message: "The highest fee can't be below the total fee.",
      });
    }
    if (values.feeIsStartingFrom && values.totalFeeMax !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["totalFeeMax"],
        message:
          "Leave the highest fee empty when the fee is shown as “starting from”.",
      });
    }
    if (values.feePerYear !== null && values.feePerYear > values.totalFee) {
      ctx.addIssue({
        code: "custom",
        path: ["feePerYear"],
        message: "Fee per year can't be more than the total fee.",
      });
    }
  });

export type UniversityCourseValues = z.output<typeof universityCourseSchema>;
export type UniversityCourseField = keyof z.input<
  typeof universityCourseSchema
>;
export type UniversityCourseErrors = Partial<
  Record<UniversityCourseField, string>
>;

export function parseUniversityCourse(
  input: unknown,
):
  | { ok: true; values: UniversityCourseValues }
  | { ok: false; errors: UniversityCourseErrors } {
  const result = universityCourseSchema.safeParse(input);
  if (result.success) return { ok: true, values: result.data };

  const errors: UniversityCourseErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as UniversityCourseField] = issue.message;
    }
  }
  return { ok: false, errors };
}

/**
 * Fees are what students act on, so a course only goes live with the date
 * its fees were checked and where they came from (ADM-10).
 */
export function courseLiveBlockers(course: {
  lastVerifiedOn: Date | string | null;
  dataSourceUrl: string | null;
  archivedAt: Date | string | null;
}): string[] {
  const blockers: string[] = [];
  if (course.archivedAt) blockers.push("It is archived. Restore it first.");
  if (!course.lastVerifiedOn) {
    blockers.push('Add the date the fees were checked ("Checked on").');
  }
  if (!course.dataSourceUrl) {
    blockers.push('Add the link the fees came from ("Source").');
  }
  return blockers;
}
