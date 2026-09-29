/**
 * Turning catalogue numbers and names into the text visitors read.
 *
 * Money is written the Indian way — lakh and crore, with Indian digit grouping —
 * because that is how fees are quoted and compared here. Pure, so every rule is
 * unit-tested and can be used on the server or in the browser.
 */

const LAKH = 100_000;
const CRORE = 10_000_000;

/** Latin digits and Indian grouping in every language: "₹1,20,000". */
const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** Exact amount: "₹85,000". */
export function formatRupees(amount: number): string {
  return rupeeFormatter.format(Math.round(amount));
}

/** Drops a trailing ".0" so we show "₹3 L", not "₹3.0 L". */
function trim(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

/**
 * Short form for cards and filters: "₹85,000", "₹1.2 L", "₹1.5 Cr".
 * Amounts below a lakh stay exact, because that is the range where the
 * difference between ₹85,000 and ₹95,000 matters to a family.
 */
export function formatFee(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "";
  if (amount >= CRORE) return `₹${trim(amount / CRORE)} Cr`;
  if (amount >= LAKH) return `₹${trim(amount / LAKH)} L`;
  return formatRupees(amount);
}

/**
 * The fee line on a result card. One course, or the cheapest and dearest of
 * several: "₹1.2 L – ₹4 L". Returns null when no fee is known, so the card
 * leaves the line out rather than showing a zero.
 */
export function formatFeeRange(
  min: number | null | undefined,
  max: number | null | undefined,
  /** "₹16 L+": fees start here and the university states no top. */
  openEnded = false,
): string | null {
  const low = typeof min === "number" && min >= 0 ? min : null;
  const high = typeof max === "number" && max >= 0 ? max : null;

  if (low === null && high === null) return null;
  if (low === null) return formatFee(high as number);
  if (openEnded) return `${formatFee(low)}+`;
  if (high === null || high === low) return formatFee(low);
  return `${formatFee(low)} – ${formatFee(high)}`;
}

/** One course's fee as the university quoted it: "₹22 L – ₹25 L", "₹16 L+", "₹14 L". */
export function formatCourseFee(course: {
  totalFee: number;
  totalFeeMax?: number | null;
  feeIsStartingFrom?: boolean;
}): string {
  return (
    formatFeeRange(
      course.totalFee,
      course.totalFeeMax ?? null,
      course.feeIsStartingFrom ?? false,
    ) ?? ""
  );
}

/** The admission cycle written the way colleges write it: 2026 → "2026-27". */
export function admissionCycle(year: number): string {
  return `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}

/** Salary packages are quoted in lakh per annum: "₹12.5 LPA". */
export function formatPackage(lpa: number | null | undefined): string | null {
  if (typeof lpa !== "number" || !Number.isFinite(lpa) || lpa <= 0) return null;
  return `₹${trim(lpa)} LPA`;
}

/** "92%" — whole numbers stay whole. */
export function formatPercent(value: number | null | undefined): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return `${trim(value)}%`;
}

/**
 * Names stored per language as JSON, e.g. states and cities:
 * { "en": "Odisha", "hi": "ओडिशा" }. Falls back to English while a language is
 * untranslated (I18N-06), and to nothing at all if the value is unusable.
 */
export function localizedName(value: unknown, locale: string): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  const names = value as Record<string, unknown>;
  const inLocale = names[locale];
  if (typeof inLocale === "string" && inLocale.trim()) return inLocale.trim();

  const inEnglish = names.en;
  return typeof inEnglish === "string" ? inEnglish.trim() : "";
}

/** "Bhubaneswar, Odisha" — and just one of them when the other is missing. */
export function formatLocation(
  city: string | null | undefined,
  state: string | null | undefined,
): string {
  return [city, state].filter((part) => part?.trim()).join(", ");
}

/**
 * A university's monogram, shown until its logo is uploaded:
 * "Kalinga Institute of Industrial Technology" → "KI", "PES University" → "PU".
 * Small words (of, and, the) and lower-case words are skipped.
 */
export function universityInitials(name: string): string {
  const words = name
    .split(/[\s,]+/)
    .filter((word) => /^[A-Z]/.test(word) && !/^(of|and|the)$/i.test(word));
  return (words[0]?.[0] ?? name.trim()[0] ?? "") + (words[1]?.[0] ?? "");
}
