import { z } from "@/lib/zod";

/**
 * The smaller parts of a university page: important dates, scholarships and
 * FAQs (ADM-02). English only here; the other languages come with
 * auto-translate. Messages are sentences for the English-only admin. Pure,
 * so every rule is unit-tested.
 */

export const DATE_EVENTS = [
  "application_start",
  "application_last_date",
  "entrance_exam",
  "result",
  "counselling",
  "fee_last_date",
  "classes_start",
  "other",
] as const;

export type DateEvent = (typeof DATE_EVENTS)[number];

/** The same words students see (messages/en.json, Catalogue.dateEvent). */
export const DATE_EVENT_LABELS: Record<DateEvent, string> = {
  application_start: "Applications open",
  application_last_date: "Last date to apply",
  entrance_exam: "Entrance exam",
  result: "Result",
  counselling: "Counselling",
  fee_last_date: "Last date to pay fees",
  classes_start: "Classes start",
  other: "Other",
};

const WEB_HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const UUID = /^[0-9a-f-]{36}$/i;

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

const requiredText = (label: string, max: number) =>
  z
    .string(`${label} is required.`)
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} can be at most ${max} characters.`);

const checkbox = z.preprocess(
  (value) => value === true || value === "on" || value === "true",
  z.boolean(),
);

/** An official page the item came from; "www.x.ac.in/y" gets https://. */
const sourceUrl = z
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
          "Source must be a web address, like https://www.example.ac.in/admissions.",
      })
      .max(300, "Source is too long.")
      .optional(),
  )
  .transform((value) => value ?? null);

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

// ---------------------------------------------------------------- Dates

export const importantDateSchema = z.object({
  event: z.enum(DATE_EVENTS, "Choose what happens on this date."),
  date: z.iso.date("Choose the date."),
  isTentative: checkbox,
  /** Blank = every course at this university. */
  universityCourseId: z
    .preprocess(
      blankToUndefined,
      z.string().regex(UUID, "Choose a course from the list.").optional(),
    )
    .transform((value) => value ?? null),
  notes: optionalText("Notes", 200),
  sourceUrl,
});

export type ImportantDateValues = z.output<typeof importantDateSchema>;
export type ImportantDateField = keyof z.input<typeof importantDateSchema>;

export function parseImportantDate(input: unknown) {
  const result = importantDateSchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<ImportantDateField>(result.error.issues),
      };
}

// ---------------------------------------------------------- Scholarships

export const scholarshipSchema = z.object({
  name: requiredText("Name", 150),
  criteria: requiredText("Who can get it", 1000),
  benefit: requiredText("What it gives", 500),
  applicableCourses: optionalText("Courses", 300),
  howToApply: optionalText("How to apply", 1000),
  sourceUrl,
});

export type ScholarshipValues = z.output<typeof scholarshipSchema>;
export type ScholarshipField = keyof z.input<typeof scholarshipSchema>;

export function parseScholarship(input: unknown) {
  const result = scholarshipSchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<ScholarshipField>(result.error.issues),
      };
}

// ------------------------------------------------------------------ FAQs

export const faqSchema = z.object({
  question: requiredText("Question", 300),
  answer: requiredText("Answer", 3000),
});

export type FaqValues = z.output<typeof faqSchema>;
export type FaqField = keyof z.input<typeof faqSchema>;

export function parseFaq(input: unknown) {
  const result = faqSchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<FaqField>(result.error.issues),
      };
}

// -------------------------------------------------------------- Ordering

/**
 * The new order after moving one item up or down, as ids. Moving the first
 * item up, or the last down, changes nothing. Pure, so the edges are tested.
 */
export function moveInOrder(
  ids: readonly string[],
  id: string,
  direction: "up" | "down",
): string[] {
  const order = [...ids];
  const from = order.indexOf(id);
  if (from === -1) return order;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= order.length) return order;
  [order[from], order[to]] = [order[to]!, order[from]!];
  return order;
}
