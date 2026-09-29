import { z } from "@/lib/zod";

/**
 * Homepage questions and testimonials the client writes (A15, TRUST-01…04).
 * English here; other languages show it until translated (I18N-06). Messages
 * are sentences for the English-only admin. Pure, so every rule is unit-tested.
 */

function blankToNull(value: unknown): unknown {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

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

// ------------------------------------------------------------------ FAQ

export const faqSchema = z.object({
  question: z
    .string("Enter the question.")
    .trim()
    .min(5, "Enter the question.")
    .max(200, "The question can be at most 200 characters."),
  answer: z
    .string("Enter the answer.")
    .trim()
    .min(5, "Enter the answer.")
    .max(2000, "The answer can be at most 2,000 characters."),
});

export type FaqValues = z.output<typeof faqSchema>;

export function parseFaq(input: unknown) {
  const result = faqSchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<keyof FaqValues>(result.error.issues),
      };
}

// ---------------------------------------------------------- testimonial

export const testimonialSchema = z.object({
  studentName: z
    .string("Enter the student's name.")
    .trim()
    .min(2, "Enter the student's name.")
    .max(80, "The name can be at most 80 characters."),
  course: z.preprocess(
    blankToNull,
    z.string().max(100, "The course can be at most 100 characters.").nullable(),
  ),
  quote: z
    .string("Enter what the student said.")
    .trim()
    .min(10, "Enter what the student said (at least 10 characters).")
    .max(500, "The quote can be at most 500 characters."),
  rating: z.preprocess((value) => {
    const text = blankToNull(value);
    return typeof text === "string" ? Number(text) : text;
  }, z.number("The rating must be a number from 1 to 5.").int("The rating must be a whole number from 1 to 5.").min(1, "The rating must be from 1 to 5.").max(5, "The rating must be from 1 to 5.").nullable()),
  consentOnFile: z.preprocess(
    (value) => value === true || value === "on" || value === "true",
    z.boolean(),
  ),
});

export type TestimonialValues = z.output<typeof testimonialSchema>;

export function parseTestimonial(input: unknown) {
  const result = testimonialSchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<keyof TestimonialValues>(result.error.issues),
      };
}

/**
 * A testimonial is shown only with the student's consent on file: real words
 * from real students, and only when they agreed (TRUST-04).
 */
export function testimonialShowBlocker(consentOnFile: boolean): string | null {
  return consentOnFile
    ? null
    : "Tick “Consent on file” first: a testimonial is shown only with the student's consent.";
}
