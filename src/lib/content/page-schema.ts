import { z } from "@/lib/zod";

/**
 * A page the client writes: About, Contact, Terms, Privacy, Refund, Disclaimer
 * (A15). English here; the page falls back to English in every language until
 * a translation exists (I18N-06). Messages are sentences for the English-only
 * admin. Pure, so every rule is unit-tested.
 *
 * The body is HTML from the editor and is cleaned again when saved and when
 * shown (sanitise-html.ts), so what is stored is already safe.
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

export const pageSchema = z.object({
  title: z
    .string("Enter the page title.")
    .trim()
    .min(2, "Enter the page title.")
    .max(150, "The title can be at most 150 characters."),
  body: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z
      .string()
      .max(60_000, "The page text is too long (60,000 characters at most)."),
  ),
  seoTitle: optionalText("The Google title", 70),
  seoDescription: optionalText("The Google description", 170),
});

export type PageValues = z.output<typeof pageSchema>;
export type PageField = keyof PageValues;

export function parsePage(input: unknown) {
  const result = pageSchema.safeParse(input);
  if (result.success) return { ok: true as const, values: result.data };

  const errors: Partial<Record<PageField, string>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as PageField] = issue.message;
    }
  }
  return { ok: false as const, errors };
}

/** The visible text of some HTML, to tell whether a page has anything on it. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Why a page can't be published yet, or null. A published page with no words
 * would be an empty legal page: the site never shows one, and never invents
 * terms on the client's behalf.
 */
export function pageLiveBlocker(body: string): string | null {
  return plainText(body).length >= 20
    ? null
    : "Write the page text first: a page with nothing on it can't go live.";
}
