import { z } from "@/lib/zod";

import { routing } from "@/i18n/routing";
import { FEE_BANDS } from "@/lib/catalogue/fee-bands";
import { normaliseIndianMobile } from "@/lib/contact";

/**
 * What a visitor may send us on a lead form (LEAD-01, HOME-04).
 *
 * One schema, used by the browser and again on the server, so the two can't
 * drift apart — and the server never trusts the browser's copy. Messages are
 * **codes**, not sentences, because the form is shown in four languages; the
 * UI turns a code into words.
 *
 * Pure, so every rule here is unit-tested.
 */

export const CLASS_QUALIFICATIONS = [
  "class-10",
  "class-12",
  "class-12-passed",
  "diploma",
  "graduate",
  "other",
] as const;

/** Which form the enquiry came from; mirrors the database's lead_form_type. */
export const LEAD_FORM_TYPES = [
  "inquiry",
  "college_list",
  "plan_interest",
  "contact",
  "landing_page",
] as const;

export type LeadFormType = (typeof LEAD_FORM_TYPES)[number];

/** Error codes the UI translates. */
export const LEAD_ERRORS = {
  nameRequired: "nameRequired",
  nameTooLong: "nameTooLong",
  phoneInvalid: "phoneInvalid",
  whatsappInvalid: "whatsappInvalid",
  emailInvalid: "emailInvalid",
  percentageInvalid: "percentageInvalid",
  consentRequired: "consentRequired",
  tooLong: "tooLong",
  invalidChoice: "invalidChoice",
} as const;

export type LeadErrorCode = keyof typeof LEAD_ERRORS;

/** Empty form fields arrive as "", which means "not answered". */
const optionalText = (max: number) =>
  z
    .preprocess((value) => {
      if (typeof value !== "string") return value ?? undefined;
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    }, z.string().max(max, LEAD_ERRORS.tooLong).optional())
    .transform((value) => value ?? null);

const optionalSlug = z
  .preprocess(
    (value) => {
      if (typeof value !== "string") return value ?? undefined;
      const trimmed = value.trim().toLowerCase();
      return trimmed === "" ? undefined : trimmed;
    },
    z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, LEAD_ERRORS.invalidChoice)
      .max(120, LEAD_ERRORS.tooLong)
      .optional(),
  )
  .transform((value) => value ?? null);

/** Checkboxes arrive as "on" when ticked and are absent when not. */
const checkbox = z.preprocess(
  (value) => value === true || value === "on" || value === "true",
  z.boolean(),
);

const phone = z
  .preprocess((value) => (typeof value === "string" ? value : ""), z.string())
  .transform((value) => normaliseIndianMobile(value))
  .refine((value): value is string => value !== null, LEAD_ERRORS.phoneInvalid);

const optionalPhone = z
  .preprocess(
    (value) => (typeof value === "string" ? value.trim() : ""),
    z.string(),
  )
  .transform((value) => (value === "" ? null : normaliseIndianMobile(value)));

const percentage = z
  .preprocess((value) => {
    if (typeof value !== "string") return value ?? undefined;
    const trimmed = value.trim();
    return trimmed === "" ? undefined : Number(trimmed);
  }, z.number(LEAD_ERRORS.percentageInvalid).min(0, LEAD_ERRORS.percentageInvalid).max(100, LEAD_ERRORS.percentageInvalid).optional())
  .transform((value) => value ?? null);

export const leadFormSchema = z
  .object({
    // Step 2 — who to contact
    name: z
      .string(LEAD_ERRORS.nameRequired)
      .trim()
      .min(2, LEAD_ERRORS.nameRequired)
      .max(80, LEAD_ERRORS.nameTooLong),
    phone,
    whatsappSameAsPhone: checkbox.default(true),
    whatsappPhone: optionalPhone,
    email: z
      .preprocess((value) => {
        if (typeof value !== "string") return value ?? undefined;
        const trimmed = value.trim();
        return trimmed === "" ? undefined : trimmed;
      }, z.email(LEAD_ERRORS.emailInvalid).max(120).optional())
      .transform((value) => value ?? null),
    classQualification: z
      .preprocess(
        (value) => (value === "" ? undefined : value),
        z.enum(CLASS_QUALIFICATIONS, LEAD_ERRORS.invalidChoice).optional(),
      )
      .transform((value) => value ?? null),
    entranceExam: optionalText(60),

    // Step 1 — what they are looking for
    courseSlug: optionalSlug,
    courseText: optionalText(100),
    cityText: optionalText(80),
    stateSlug: optionalSlug,
    percentage,
    budget: z
      .preprocess(
        (value) => (value === "" ? undefined : value),
        z.enum(FEE_BANDS, LEAD_ERRORS.invalidChoice).optional(),
      )
      .transform((value) => value ?? null),

    // Consent and context
    consent: checkbox.refine(
      (value) => value === true,
      LEAD_ERRORS.consentRequired,
    ),
    locale: z.enum(routing.locales, LEAD_ERRORS.invalidChoice),
    formType: z.enum(LEAD_FORM_TYPES, LEAD_ERRORS.invalidChoice),
    sourcePage: optionalText(300),
    /** The university or plan page the form was on, for the enquiry record. */
    universitySlug: optionalSlug,
    /** The campaign landing page the form was on, for the "which ad works" report. */
    landingSlug: optionalSlug,
    planSlug: optionalSlug,
  })
  .transform((values) => ({
    ...values,
    // "WhatsApp same as mobile" is what most students tick, so honour it here
    // once instead of at every place that reads the lead.
    whatsappPhone: values.whatsappSameAsPhone
      ? values.phone
      : values.whatsappPhone,
  }));

export type LeadFormValues = z.output<typeof leadFormSchema>;

/** Field name → error code, ready for the UI to translate. */
export type LeadFormErrors = Partial<
  Record<keyof z.input<typeof leadFormSchema>, LeadErrorCode>
>;

export type LeadParseResult =
  { ok: true; values: LeadFormValues } | { ok: false; errors: LeadFormErrors };

function asErrorCode(message: string): LeadErrorCode {
  return message in LEAD_ERRORS
    ? (message as LeadErrorCode)
    : LEAD_ERRORS.invalidChoice;
}

/**
 * Validates one submission. Never throws: a form full of mistakes comes back
 * as a map of field to error code, and the form shows them all at once.
 */
export function parseLeadForm(input: unknown): LeadParseResult {
  const result = leadFormSchema.safeParse(input);
  if (result.success) return { ok: true, values: result.data };

  const errors: LeadFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as keyof LeadFormErrors] = asErrorCode(issue.message);
    }
  }
  return { ok: false, errors };
}

/** Turns a submitted form into the plain object the schema expects. */
export function leadFormObject(formData: FormData): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}
