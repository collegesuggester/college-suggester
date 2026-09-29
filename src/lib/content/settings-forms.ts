import { z } from "@/lib/zod";

import { normalisePhone } from "@/lib/contact";

/**
 * The website settings the admin edits (A19, ADM-05, TRK-01): contact details,
 * admission year, homepage numbers and the tracking IDs. Messages are
 * sentences for the English-only admin. Pure, so every rule is unit-tested.
 *
 * A blank field means "not filled in yet". The site leaves out whatever is
 * blank (no button, no number, no script), so nothing is invented.
 */

function blankToNull(value: unknown): unknown {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/** One issue per field, the first found. */
function firstErrors<T extends string>(
  issues: { path: PropertyKey[]; message: string }[],
): Partial<Record<T, string>> {
  const errors: Partial<Record<T, string>> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as T] = issue.message;
    }
  }
  return errors;
}

// -------------------------------------------------------------- contact

const dialable = (label: string) =>
  z
    .preprocess(blankToNull, z.string().max(30).nullable())
    .transform((value, ctx) => {
      if (value === null) return null;
      const digits = normalisePhone(value);
      if (!digits) {
        ctx.addIssue({
          code: "custom",
          message: `${label} isn't a number people can dial. Write it like 98765 43210 or +91 98765 43210.`,
        });
        return z.NEVER;
      }
      return digits;
    });

export const contactFormSchema = z.object({
  phone: dialable("The phone number"),
  whatsapp: dialable("The WhatsApp number"),
  email: z.preprocess(
    blankToNull,
    z.email("Enter a valid email address.").max(120).nullable(),
  ),
  address: z.preprocess(
    blankToNull,
    z
      .string()
      .max(300, "The address can be at most 300 characters.")
      .nullable(),
  ),
});

export type ContactFormValues = z.output<typeof contactFormSchema>;

export function parseContactForm(input: unknown) {
  const result = contactFormSchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<keyof ContactFormValues>(result.error.issues),
      };
}

// ------------------------------------------------------- admission year

export const admissionYearFormSchema = z.object({
  year: z.preprocess(
    (value) => (typeof value === "string" ? Number(value.trim()) : value),
    z
      .number("Enter the year as a number, for example 2026.")
      .int("Enter the year as a whole number.")
      .min(2000, "The year can't be before 2000.")
      .max(2100, "The year can't be after 2100."),
  ),
});

export function parseAdmissionYearForm(input: unknown) {
  const result = admissionYearFormSchema.safeParse(input);
  return result.success
    ? { ok: true as const, value: result.data.year }
    : {
        ok: false as const,
        errors: firstErrors<"year">(result.error.issues),
      };
}

// ------------------------------------------------------- homepage stats

/** How many numbers the homepage strip can show. */
export const STAT_SLOTS = 4;

export type HomepageStat = { label: string; value: string; show: boolean };

/**
 * Up to four "number + label" pairs (for example "2,000+" "students guided").
 * A row with no label and no value is dropped; a half-filled one is refused,
 * because a number without words (or the reverse) means nothing.
 * Stored only when the client has real figures (TRUST-04).
 */
export function parseStatsForm(
  fields: Record<string, string | undefined>,
):
  | { ok: true; stats: HomepageStat[] }
  | { ok: false; errors: Record<string, string> } {
  const stats: HomepageStat[] = [];
  const errors: Record<string, string> = {};

  for (let slot = 1; slot <= STAT_SLOTS; slot += 1) {
    const label = (fields[`label${slot}`] ?? "").trim();
    const value = (fields[`value${slot}`] ?? "").trim();
    if (label === "" && value === "") continue;

    if (value === "") errors[`value${slot}`] = "Add the number for this row.";
    else if (value.length > 20) {
      errors[`value${slot}`] = "The number can be at most 20 characters.";
    }
    if (label === "") errors[`label${slot}`] = "Add the words for this row.";
    else if (label.length > 40) {
      errors[`label${slot}`] = "The words can be at most 40 characters.";
    }

    stats.push({ label, value, show: fields[`show${slot}`] === "on" });
  }

  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, stats };
}

// ------------------------------------------------------------- tracking

const idField = (pattern: RegExp, message: string) =>
  z.preprocess(blankToNull, z.string().regex(pattern, message).nullable());

export const trackingFormSchema = z.object({
  gtmId: idField(
    /^GTM-[A-Z0-9]{4,10}$/,
    "A Google Tag Manager ID looks like GTM-ABC1234.",
  ),
  ga4Id: idField(
    /^G-[A-Z0-9]{6,12}$/,
    "A Google Analytics 4 ID looks like G-ABC123XYZ4.",
  ),
  pixelId: idField(/^[0-9]{8,20}$/, "A Meta Pixel ID is 8 to 20 digits."),
  adsId: idField(
    /^AW-[0-9]{6,14}$/,
    "A Google Ads ID looks like AW-123456789.",
  ),
  adsLabel: idField(
    /^[A-Za-z0-9_-]{6,40}$/,
    "A Google Ads conversion label is letters, digits, - and _ only.",
  ),
});

export type TrackingFormValues = z.output<typeof trackingFormSchema>;

export function parseTrackingForm(input: unknown) {
  const result = trackingFormSchema.safeParse(input);
  if (!result.success) {
    return {
      ok: false as const,
      errors: firstErrors<keyof TrackingFormValues>(result.error.issues),
    };
  }
  const values = result.data;
  if (values.adsLabel && !values.adsId) {
    return {
      ok: false as const,
      errors: {
        adsId: "Add the Google Ads ID this conversion label belongs to.",
      },
    };
  }
  return { ok: true as const, values };
}

/** Reads the stored tracking setting; anything unusable counts as "not set". */
export function readTracking(value: unknown): TrackingFormValues {
  const parsed = trackingFormSchema.safeParse(
    value && typeof value === "object" ? value : {},
  );
  return parsed.success
    ? parsed.data
    : { gtmId: null, ga4Id: null, pixelId: null, adsId: null, adsLabel: null };
}

/** Reads the stored homepage stats; only well-formed, shown rows are returned. */
export function readStats(value: unknown): HomepageStat[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item): HomepageStat[] => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      return typeof row.label === "string" &&
        typeof row.value === "string" &&
        row.label.trim() &&
        row.value.trim()
        ? [{ label: row.label, value: row.value, show: row.show === true }]
        : [];
    })
    .slice(0, STAT_SLOTS);
}
