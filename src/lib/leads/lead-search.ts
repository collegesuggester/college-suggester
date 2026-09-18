import type { Prisma } from "@/generated/prisma/client";

/**
 * What a counsellor typed into the leads search, and what it means.
 *
 * One box takes a name, a mobile number, an email or an LD- code, so the
 * first job is to decide which of those it is — searching every column for
 * every query is how "Kaushal" once matched every lead (an empty phone
 * search matches everything). Each kind then gets the matching rule that
 * suits it. Pure, so every rule is unit-tested.
 */

export type LeadQuery =
  | { kind: "empty" }
  /** A number or code too short to mean anything: 1–2 digits. */
  | { kind: "tooShort" }
  | { kind: "code"; code: string }
  | { kind: "phone"; digits: string }
  | { kind: "email"; text: string }
  | { kind: "name"; words: string[] };

/** Long enough for any real search; longer is a paste accident. */
export const MAX_QUERY_LENGTH = 100;

/** The fewest digits that narrow a list of phone numbers usefully. */
export const MIN_PHONE_DIGITS = 3;

const INDIA_CODE = "91";
const NATIONAL_LENGTH = 10;

/**
 * A number as it is stored for comparison: digits only, without the
 * trunk "0" or the country code, so "098989 89898", "+91 98989-89898" and
 * "9898989898" are the same search. Stored numbers carry the country code,
 * so a national number is always found inside them.
 */
export function normaliseSearchDigits(input: string): string {
  let digits = input.replace(/\D/g, "");
  digits = digits.replace(/^0+/, "");
  if (digits.length > NATIONAL_LENGTH && digits.startsWith(INDIA_CODE)) {
    digits = digits.slice(INDIA_CODE.length);
  }
  return digits;
}

export function classifyLeadQuery(input: string | null | undefined): LeadQuery {
  const text = (input ?? "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUERY_LENGTH);

  if (text === "") return { kind: "empty" };

  // "LD-000008", "ld-8", "LD 8", "ld8" — the code from an alert email.
  const code = /^ld[\s-]?0*(\d{1,12})$/i.exec(text);
  if (code?.[1]) {
    return { kind: "code", code: `LD-${code[1].padStart(6, "0")}` };
  }

  if (text.includes("@")) return { kind: "email", text: text.toLowerCase() };

  // Only digits and the punctuation people put in phone numbers.
  if (/^[\d\s+\-().]+$/.test(text)) {
    const digits = normaliseSearchDigits(text);
    return digits.length >= MIN_PHONE_DIGITS
      ? { kind: "phone", digits }
      : { kind: "tooShort" };
  }

  // Anything with letters is a name. Each word must appear, in any order.
  // Marks (\p{M}) are part of a word: Hindi, Bengali and Odia vowel signs
  // like the "ा" in "रिया" are marks, not letters.
  const words = text
    .split(" ")
    .map((word) =>
      word.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ""),
    )
    .filter(Boolean);
  return words.length > 0 ? { kind: "name", words } : { kind: "empty" };
}

/**
 * The database filter for a search, or null when there is nothing to filter
 * by. A query that can't mean anything matches nothing — never everything.
 */
export function leadSearchWhere(
  input: string | null | undefined,
): Prisma.LeadWhereInput | null {
  const query = classifyLeadQuery(input);

  switch (query.kind) {
    case "empty":
      return null;

    case "tooShort":
      // An impossible id: an empty result, clearly, rather than a guess.
      return { id: { in: [] } };

    case "code":
      return { code: query.code };

    case "phone":
      return {
        OR: [
          { phone: { contains: query.digits } },
          { whatsappPhone: { contains: query.digits } },
        ],
      };

    case "email":
      return { email: { contains: query.text, mode: "insensitive" } };

    case "name":
      return {
        AND: query.words.map((word) => ({
          name: { contains: word, mode: "insensitive" as const },
        })),
      };
  }
}
