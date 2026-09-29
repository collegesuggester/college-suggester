import { z } from "@/lib/zod";

/**
 * The JEE Main candidate count the admin sets on the Settings page: how many
 * candidates appeared, so a student's percentile can be turned into a rank.
 * Leaving it all blank switches the percentile box off. When a count is
 * given, the year and the official source come with it (no guessed data).
 * Messages are for the English-only admin. Pure, so unit-tested.
 */

const WEB_HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function blankToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value ?? undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** "13,00,000" reads as 1300000. */
function toNumber(value: unknown): unknown {
  const text = blankToUndefined(value);
  if (typeof text !== "string") return text;
  const cleaned = text.replace(/[,\s]/g, "");
  return cleaned === "" ? undefined : Number(cleaned);
}

const wholeNumber = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} must be a number.` })
    .refine(Number.isInteger, `${label} must be a whole number.`)
    .refine((n) => n >= min, `${label} can't be below ${min}.`)
    .refine((n) => n <= max, `${label} can't be above ${max}.`);

export const jeeSettingSchema = z
  .object({
    candidates: z
      .preprocess(
        toNumber,
        wholeNumber("Candidates", 1_000, 10_000_000).optional(),
      )
      .transform((value) => value ?? null),
    year: z
      .preprocess(toNumber, wholeNumber("Year", 2000, 2100).optional())
      .transform((value) => value ?? null),
    sourceUrl: z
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
              "Source must be a web address, like https://jeemain.nta.nic.in/…",
          })
          .max(300, "Source is too long.")
          .optional(),
      )
      .transform((value) => value ?? null),
  })
  .superRefine((values, ctx) => {
    if (values.candidates === null) return;
    if (values.year === null) {
      ctx.addIssue({
        code: "custom",
        path: ["year"],
        message: "Say which year this count is for.",
      });
    }
    if (values.sourceUrl === null) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceUrl"],
        message: "Source is required: the official NTA result notice.",
      });
    }
  });

export type JeeSettingValues = z.output<typeof jeeSettingSchema>;
export type JeeSettingField = keyof z.input<typeof jeeSettingSchema>;

export function parseJeeSetting(input: unknown) {
  const result = jeeSettingSchema.safeParse(input);
  if (result.success) return { ok: true as const, values: result.data };

  const errors: Partial<Record<JeeSettingField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as JeeSettingField] = issue.message;
    }
  }
  return { ok: false as const, errors };
}
