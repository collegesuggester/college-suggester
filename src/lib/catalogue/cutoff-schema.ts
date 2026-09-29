import { z } from "@/lib/zod";

import { CUTOFF_CATEGORIES } from "./cutoffs";

/**
 * One cutoff row on a university's "Cutoffs" tab: last year's closing rank
 * for a course through an exam, copied from the official counselling result.
 * The source link is required (no guessed data). The limits mirror the
 * database's CHECK constraint; messages are for the English-only admin.
 * Pure, so every rule is unit-tested.
 */

const UUID = /^[0-9a-f-]{36}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WEB_HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function blankToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value ?? undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** "45,000" reads as 45000. */
function toNumber(value: unknown): unknown {
  const text = blankToUndefined(value);
  if (typeof text !== "string") return text;
  const cleaned = text.replace(/[,\s]/g, "");
  return cleaned === "" ? undefined : Number(cleaned);
}

const wholeRank = (label: string) =>
  z
    .number({
      error: (issue) =>
        issue.input === undefined
          ? `${label} is required.`
          : `${label} must be a number.`,
    })
    .refine(Number.isInteger, `${label} must be a whole number.`)
    .refine((n) => n >= 1, `${label} must be 1 or more.`)
    .refine((n) => n <= 10_000_000, `${label} is too large.`);

export function currentYear(): number {
  return new Date().getFullYear();
}

export const cutoffSchema = z
  .object({
    universityCourseId: z
      .string("Choose the course.")
      .regex(UUID, "Choose the course."),
    examSlug: z
      .string("Choose the exam.")
      .trim()
      .regex(SLUG, "Choose the exam."),
    year: z.preprocess(
      toNumber,
      z
        .number({
          error: (issue) =>
            issue.input === undefined
              ? "Year is required."
              : "Year must be a number.",
        })
        .refine(Number.isInteger, "Year must be a whole number.")
        .refine((n) => n >= 2000, "Year can't be before 2000.")
        .refine(
          (n) => n <= currentYear() + 1,
          "Year can't be after next year.",
        ),
    ),
    category: z.enum(CUTOFF_CATEGORIES, "Choose the seat category."),
    openingRank: z
      .preprocess(toNumber, wholeRank("Opening rank").optional())
      .transform((value) => value ?? null),
    closingRank: z.preprocess(toNumber, wholeRank("Closing rank")),
    sourceUrl: z.preprocess(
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
            "Source is required: the official result page, like https://josaa.nic.in/…",
        })
        .max(300, "Source is too long."),
    ),
  })
  .superRefine((values, ctx) => {
    if (
      values.openingRank !== null &&
      values.openingRank > values.closingRank
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["openingRank"],
        message: "The opening rank can't be above the closing rank.",
      });
    }
  });

export type CutoffValues = z.output<typeof cutoffSchema>;
export type CutoffField = keyof z.input<typeof cutoffSchema>;

export function parseCutoff(input: unknown) {
  const result = cutoffSchema.safeParse(input);
  if (result.success) return { ok: true as const, values: result.data };

  const errors: Partial<Record<CutoffField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as CutoffField] = issue.message;
    }
  }
  return { ok: false as const, errors };
}
