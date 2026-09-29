import { z } from "@/lib/zod";

/**
 * Shapes for the JSON in `site_settings` (docs/04 §site_settings).
 *
 * Kept apart from the database reader so the rules can be tested on their own:
 * these are what stands between a typo in the admin panel and a page that
 * won't render.
 */

/** A blank string from an admin form means "not filled in yet", not "". */
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || null)
  .nullable()
  .catch(null)
  .default(null);

export const contactSchema = z.object({
  phone: optionalText,
  whatsapp: optionalText,
  email: optionalText,
  address: optionalText,
});

export type ContactDetails = z.infer<typeof contactSchema>;

export const NO_CONTACT_DETAILS: ContactDetails = {
  phone: null,
  whatsapp: null,
  email: null,
  address: null,
};

/**
 * Contact details, or empty ones when the setting is missing or malformed.
 * Never throws: a broken setting must not take down every page that renders
 * the header.
 */
export function parseContactDetails(value: unknown): ContactDetails {
  const parsed = contactSchema.safeParse(value);
  return parsed.success ? parsed.data : NO_CONTACT_DETAILS;
}

export const admissionYearSchema = z.number().int().min(2000).max(2100);

/** Admission year, falling back to the current year when unusable. */
export function parseAdmissionYear(
  value: unknown,
  currentYear: number,
): number {
  const parsed = admissionYearSchema.safeParse(value);
  return parsed.success ? parsed.data : currentYear;
}

/**
 * How generous the percentage finder is (docs/04 §5). The client can widen or
 * tighten both margins in the admin panel without a code change.
 */
export const matchThresholdsSchema = z.object({
  goodMarginPercent: z.number().min(0).max(50).catch(5).default(5),
  budgetOverrunPercent: z.number().min(0).max(100).catch(20).default(20),
});

export type MatchThresholdSettings = z.infer<typeof matchThresholdsSchema>;

export const DEFAULT_MATCH_THRESHOLDS: MatchThresholdSettings = {
  goodMarginPercent: 5,
  budgetOverrunPercent: 20,
};

/** Never throws: a bad setting falls back to the agreed defaults. */
export function parseMatchThresholds(value: unknown): MatchThresholdSettings {
  const parsed = matchThresholdsSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_MATCH_THRESHOLDS;
}
