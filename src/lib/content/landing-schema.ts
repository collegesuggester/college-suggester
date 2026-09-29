import { z } from "@/lib/zod";

/**
 * A campaign landing page (LP-01…03): one headline, a few reasons, and the
 * enquiry form, at a short address like /btech-admission-2026 for an ad to
 * point at. English here; other languages show it until translated (I18N-06).
 * Messages are sentences for the English-only admin. Pure, so every rule is
 * unit-tested.
 */

/**
 * Addresses a landing page may never take: they belong to the website's own
 * pages and areas, or to the languages. Checked when the page is created.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "partner",
  "student",
  "api",
  "media",
  "sitemap",
  "robots",
  "en",
  "hi",
  "bn",
  "or",
  "universities",
  "courses",
  "college-finder",
  "compare",
  "plans",
  "join-as-partner",
  "login",
  "thank-you",
  "admission",
  "blog",
  "about",
  "contact",
  "privacy-policy",
  "terms",
  "refund-policy",
  "disclaimer",
]);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugProblem(slug: string): string | null {
  // Reserved first: the two-letter language codes are also too short.
  if (RESERVED_SLUGS.has(slug)) {
    return "That address belongs to another page of the website. Choose a different one.";
  }
  if (slug.length < 3 || slug.length > 60 || !SLUG.test(slug)) {
    return "Use 3 to 60 lowercase letters, digits and hyphens, like btech-admission-2026.";
  }
  return null;
}

const optionalText = (label: string, max: number) =>
  z.preprocess(
    (value) => {
      if (typeof value !== "string") return value ?? null;
      const trimmed = value.trim();
      return trimmed === "" ? null : trimmed;
    },
    z
      .string()
      .max(max, `${label} can be at most ${max} characters.`)
      .nullable(),
  );

export const MAX_BULLETS = 8;

export const landingSchema = z.object({
  headline: z
    .string("Enter the headline.")
    .trim()
    .min(5, "Enter the headline.")
    .max(120, "The headline can be at most 120 characters."),
  subheadline: optionalText("The line under the headline", 200),
  bullets: z.preprocess(
    (value) =>
      typeof value === "string"
        ? value
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [],
    z
      .array(z.string().max(120, "Each reason can be at most 120 characters."))
      .max(MAX_BULLETS, `List at most ${MAX_BULLETS} reasons.`),
  ),
  formTitle: optionalText("The form title", 80),
  seoTitle: optionalText("The Google title", 70),
  seoDescription: optionalText("The Google description", 170),
  isIndexable: z.preprocess(
    (value) => value === true || value === "on" || value === "true",
    z.boolean(),
  ),
});

export type LandingValues = z.output<typeof landingSchema>;
export type LandingField = keyof LandingValues | "slug";

export function parseLanding(input: unknown) {
  const result = landingSchema.safeParse(input);
  if (result.success) return { ok: true as const, values: result.data };

  const errors: Partial<Record<LandingField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as LandingField] = issue.message;
    }
  }
  return { ok: false as const, errors };
}
