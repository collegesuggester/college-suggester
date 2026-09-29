import { z } from "@/lib/zod";

/**
 * A guidance plan the client edits (A12, PLAN-01): name, price, features. The
 * four tiers are fixed; the client changes what each says and costs. English
 * here; other languages show it until translated (I18N-06). Pure, so every
 * rule is unit-tested.
 */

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

export const MAX_FEATURES = 12;

/** One feature per line; blank lines are dropped. */
export function splitFeatures(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export const planSchema = z.object({
  name: z
    .string("Enter the plan's name.")
    .trim()
    .min(2, "Enter the plan's name.")
    .max(60, "The name can be at most 60 characters."),
  tagline: optionalText("The tagline", 120),
  /** In rupees, as the client thinks of it; stored as paise (Razorpay). */
  priceRupees: z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;
      const cleaned = value.replace(/[₹,\s]/g, "");
      return cleaned === "" ? undefined : Number(cleaned);
    },
    z
      .number("Enter the price in rupees, for example 4999.")
      .int("Enter the price as a whole number of rupees.")
      .min(0, "The price can't be below 0.")
      .max(1_000_000, "The price can't be above ₹10,00,000."),
  ),
  features: z.preprocess(
    (value) => (typeof value === "string" ? splitFeatures(value) : []),
    z
      .array(z.string().max(120, "Each feature can be at most 120 characters."))
      .max(MAX_FEATURES, `A plan can list at most ${MAX_FEATURES} features.`),
  ),
  termsText: optionalText("The terms", 2000),
  includesDedicatedMentor: z.preprocess(
    (value) => value === true || value === "on" || value === "true",
    z.boolean(),
  ),
  isMostPopular: z.preprocess(
    (value) => value === true || value === "on" || value === "true",
    z.boolean(),
  ),
});

export type PlanValues = z.output<typeof planSchema>;
export type PlanField = keyof PlanValues;

export function parsePlan(input: unknown) {
  const result = planSchema.safeParse(input);
  if (result.success) return { ok: true as const, values: result.data };

  const errors: Partial<Record<PlanField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as PlanField] = issue.message;
    }
  }
  return { ok: false as const, errors };
}

/** Rupees → paise, the unit Razorpay and the database use. */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
