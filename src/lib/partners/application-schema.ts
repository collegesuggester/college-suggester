import { z } from "@/lib/zod";

import { routing } from "@/i18n/routing";
import { normaliseIndianMobile } from "@/lib/contact";

/**
 * The "Join as Partner" form (PRT-02).
 *
 * Counsellors apply; nobody becomes a partner by filling this in. An
 * application is reviewed by an admin, who checks documents offline before any
 * account exists (PRT-04, PRT-13).
 *
 * Same shape as the lead form: codes rather than sentences, because the page
 * is shown in four languages, and pure so the rules are unit-tested.
 */

/** What a counsellor can advise on, from the client's own course categories. */
export const PARTNER_STREAMS = [
  "engineering",
  "management",
  "computer-applications",
  "medical",
  "law",
  "design",
  "other",
] as const;

export const PARTNER_AVAILABILITY = [
  "full-time",
  "part-time",
  "weekends",
] as const;

export const PARTNER_ERRORS = {
  nameRequired: "nameRequired",
  phoneInvalid: "phoneInvalid",
  emailInvalid: "emailInvalid",
  cityRequired: "cityRequired",
  experienceInvalid: "experienceInvalid",
  studentsInvalid: "studentsInvalid",
  linkInvalid: "linkInvalid",
  consentRequired: "consentRequired",
  tooLong: "tooLong",
  invalidChoice: "invalidChoice",
} as const;

export type PartnerErrorCode = keyof typeof PARTNER_ERRORS;

const optionalText = (max: number) =>
  z
    .preprocess((value) => {
      if (typeof value !== "string") return value ?? undefined;
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    }, z.string().max(max, PARTNER_ERRORS.tooLong).optional())
    .transform((value) => value ?? null);

const wholeNumber = (max: number, code: PartnerErrorCode) =>
  z
    .preprocess((value) => {
      if (typeof value !== "string") return value ?? undefined;
      const trimmed = value.trim();
      return trimmed === "" ? undefined : Number(trimmed);
    }, z.number(code).int(code).min(0, code).max(max, code).optional())
    .transform((value) => value ?? null);

const checkbox = z.preprocess(
  (value) => value === true || value === "on" || value === "true",
  z.boolean(),
);

/** A multi-select arrives as repeated fields; a single choice as one string. */
const choices = <T extends string>(allowed: readonly T[]) =>
  z
    .preprocess(
      (value) => {
        const list =
          typeof value === "string"
            ? [value]
            : Array.isArray(value)
              ? value
              : [];
        return list.filter((item): item is T => allowed.includes(item as T));
      },
      z.array(z.enum(allowed)),
    )
    .transform((value) => [...new Set(value)]);

export const partnerApplicationSchema = z.object({
  name: z
    .string(PARTNER_ERRORS.nameRequired)
    .trim()
    .min(2, PARTNER_ERRORS.nameRequired)
    .max(80, PARTNER_ERRORS.tooLong),
  phone: z
    .preprocess((value) => (typeof value === "string" ? value : ""), z.string())
    .transform((value) => normaliseIndianMobile(value))
    .refine(
      (value): value is string => value !== null,
      PARTNER_ERRORS.phoneInvalid,
    ),
  email: z.email(PARTNER_ERRORS.emailInvalid).max(120, PARTNER_ERRORS.tooLong),
  city: z
    .string(PARTNER_ERRORS.cityRequired)
    .trim()
    .min(2, PARTNER_ERRORS.cityRequired)
    .max(80, PARTNER_ERRORS.tooLong),
  stateSlug: z
    .preprocess(
      (value) => {
        if (typeof value !== "string") return value ?? undefined;
        const trimmed = value.trim().toLowerCase();
        return trimmed === "" ? undefined : trimmed;
      },
      z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, PARTNER_ERRORS.invalidChoice)
        .optional(),
    )
    .transform((value) => value ?? null),

  qualification: optionalText(120),
  experienceYears: wholeNumber(60, PARTNER_ERRORS.experienceInvalid),
  streams: choices(PARTNER_STREAMS),
  languages: choices(routing.locales),
  organisation: optionalText(120),
  studentsPerYear: wholeNumber(100_000, PARTNER_ERRORS.studentsInvalid),
  universitiesWorkedWith: optionalText(500),
  linkedinUrl: z
    .preprocess((value) => {
      if (typeof value !== "string") return value ?? undefined;
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    }, z.url(PARTNER_ERRORS.linkInvalid).max(300).optional())
    .transform((value) => value ?? null),
  availability: z
    .preprocess(
      (value) => (value === "" ? undefined : value),
      z.enum(PARTNER_AVAILABILITY, PARTNER_ERRORS.invalidChoice).optional(),
    )
    .transform((value) => value ?? null),

  consent: checkbox.refine(
    (value) => value === true,
    PARTNER_ERRORS.consentRequired,
  ),
  locale: z.enum(routing.locales, PARTNER_ERRORS.invalidChoice),
});

export type PartnerApplicationValues = z.output<
  typeof partnerApplicationSchema
>;

export type PartnerApplicationErrors = Partial<
  Record<keyof z.input<typeof partnerApplicationSchema>, PartnerErrorCode>
>;

export type PartnerParseResult =
  | { ok: true; values: PartnerApplicationValues }
  | { ok: false; errors: PartnerApplicationErrors };

function asErrorCode(message: string): PartnerErrorCode {
  return message in PARTNER_ERRORS
    ? (message as PartnerErrorCode)
    : PARTNER_ERRORS.invalidChoice;
}

export function parsePartnerApplication(input: unknown): PartnerParseResult {
  const result = partnerApplicationSchema.safeParse(input);
  if (result.success) return { ok: true, values: result.data };

  const errors: PartnerApplicationErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as keyof PartnerApplicationErrors] = asErrorCode(
        issue.message,
      );
    }
  }
  return { ok: false, errors };
}

/** Repeated fields (the multi-selects) have to survive the trip from FormData. */
export function partnerFormObject(formData: FormData): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    const all = formData.getAll(key).filter((v) => typeof v === "string");
    values[key] = all.length > 1 ? all : all[0];
  }
  return values;
}
