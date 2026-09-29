import { z } from "@/lib/zod";

import { FEE_BANDS } from "@/lib/catalogue/fee-bands";
import { normaliseIndianMobile } from "@/lib/contact";

import { CLASS_QUALIFICATIONS } from "./lead-schema";

/**
 * A lead added by hand from the admin panel (LEAD-08b): a phone call or a
 * walk-in. Messages are sentences for the English-only admin. Pure, so every
 * rule is unit-tested.
 *
 * Only the name and the mobile number are required; the admin must also
 * confirm the student agreed to be contacted (DPDP).
 */

/** Where a hand-added or imported lead came from (admin-only, LEAD-08). */
export const MANUAL_SOURCES = [
  { value: "phone_call", label: "Phone call" },
  { value: "walk_in", label: "Walk-in" },
  { value: "referral", label: "Referral" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "google", label: "Google" },
  { value: "youtube", label: "YouTube" },
  { value: "other", label: "Other" },
] as const;

export type ManualSource = (typeof MANUAL_SOURCES)[number]["value"];

const SOURCE_VALUES = MANUAL_SOURCES.map((source) => source.value) as [
  ManualSource,
  ...ManualSource[],
];

export const CLASS_QUALIFICATION_LABELS: Record<
  (typeof CLASS_QUALIFICATIONS)[number],
  string
> = {
  "class-10": "Class 10",
  "class-12": "Class 12 (appearing)",
  "class-12-passed": "Class 12 (passed)",
  diploma: "Diploma",
  graduate: "Graduate",
  other: "Other",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function blankToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value ?? undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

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

export const manualLeadSchema = z.object({
  name: z
    .string("Enter the student's name.")
    .trim()
    .min(2, "Enter the student's name.")
    .max(80, "The name can be at most 80 characters."),
  phone: z
    .preprocess((value) => (typeof value === "string" ? value : ""), z.string())
    .transform((value) => normaliseIndianMobile(value))
    .refine(
      (value): value is string => value !== null,
      "Enter a 10-digit Indian mobile number.",
    ),
  whatsappPhone: z
    .preprocess(
      (value) => (typeof value === "string" ? value.trim() : ""),
      z.string(),
    )
    // An unusable number becomes null here; parseManualLead reports it.
    .transform((value) => (value === "" ? null : normaliseIndianMobile(value))),
  email: z
    .preprocess(
      blankToUndefined,
      z.email("Enter a valid email address.").max(120).optional(),
    )
    .transform((value) => value ?? null),
  classQualification: z
    .preprocess(
      blankToUndefined,
      z.enum(CLASS_QUALIFICATIONS, "Choose from the list.").optional(),
    )
    .transform((value) => value ?? null),
  courseText: optionalText("Course", 100),
  cityText: optionalText("City", 80),
  entranceExam: optionalText("Entrance exam", 60),
  percentage: z
    .preprocess((value) => {
      const text = blankToUndefined(value);
      return typeof text === "string" ? Number(text) : text;
    }, z.number("Enter the percentage as a number.").min(0, "The percentage can't be below 0.").max(100, "The percentage can't be above 100.").optional())
    .transform((value) => value ?? null),
  budget: z
    .preprocess(
      blankToUndefined,
      z.enum(FEE_BANDS, "Choose from the list.").optional(),
    )
    .transform((value) => value ?? null),
  sourceChannel: z.enum(SOURCE_VALUES, "Choose where this lead came from."),
  campaign: optionalText("Campaign", 100),
  remarks: optionalText("Remarks", 500),
  /** Blank = leave unassigned. */
  partnerId: z
    .preprocess(
      blankToUndefined,
      z.string().regex(UUID, "Choose a partner from the list.").optional(),
    )
    .transform((value) => value ?? null),
  consent: z.literal("on", {
    error: "Confirm that the student agreed to be contacted.",
  }),
});

export type ManualLeadValues = z.output<typeof manualLeadSchema>;
export type ManualLeadField = keyof z.input<typeof manualLeadSchema>;

export function parseManualLead(input: unknown) {
  const result = manualLeadSchema.safeParse(input);
  const rawWhatsapp =
    input && typeof input === "object"
      ? String((input as Record<string, unknown>).whatsappPhone ?? "").trim()
      : "";

  const errors: Partial<Record<ManualLeadField, string>> = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !(field in errors)) {
        errors[field as ManualLeadField] = issue.message;
      }
    }
  } else if (rawWhatsapp !== "" && result.data.whatsappPhone === null) {
    errors.whatsappPhone = "Enter a 10-digit Indian mobile number.";
  }

  if (!result.success || Object.keys(errors).length > 0) {
    return { ok: false as const, errors };
  }
  return { ok: true as const, values: result.data };
}
