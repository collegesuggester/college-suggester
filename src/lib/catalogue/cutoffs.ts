/**
 * Admission cutoffs and the "Can I get in?" check. Pure, so every rule is
 * unit-tested.
 *
 * A cutoff is last year's closing rank from the official counselling result
 * (JoSAA and the like). A student's rank is compared with it; the answer is
 * always indicative, because a cutoff moves every year. A college with no
 * published cutoff gets no answer at all: nothing is guessed.
 */

export const CUTOFF_CATEGORIES = ["general", "obc", "sc", "st", "ews"] as const;
export type CutoffCategory = (typeof CUTOFF_CATEGORIES)[number];

export const CUTOFF_CATEGORY_LABELS: Record<CutoffCategory, string> = {
  general: "General (Open)",
  obc: "OBC",
  sc: "SC",
  st: "ST",
  ews: "EWS",
};

export type CutoffRow = {
  examSlug: string;
  examName: string;
  year: number;
  category: CutoffCategory;
  openingRank: number | null;
  closingRank: number;
};

export type Chance = "likely" | "possible";

/** A rank at or inside 90% of last year's closing rank is likely. */
export const LIKELY_FACTOR = 0.9;
/** Up to 10% beyond last year's closing rank is still possible: cutoffs move. */
export const POSSIBLE_FACTOR = 1.1;

/**
 * A JEE percentile as an approximate All India Rank: the share of candidates
 * who scored higher, applied to the number who appeared. Null when either
 * figure is unusable (the candidate count is never assumed).
 */
export function percentileToRank(
  percentile: number,
  candidates: number | null,
): number | null {
  if (candidates === null || !Number.isFinite(percentile)) return null;
  if (percentile < 0 || percentile > 100) return null;
  return Math.max(1, Math.ceil(((100 - percentile) / 100) * candidates));
}

/** The number of candidates who appeared, from a setting; null unless sensible. */
export function parseCandidateCount(value: unknown): number | null {
  const count =
    value && typeof value === "object"
      ? (value as { candidates?: unknown }).candidates
      : null;
  return typeof count === "number" &&
    Number.isInteger(count) &&
    count >= 1_000 &&
    count <= 10_000_000
    ? count
    : null;
}

/**
 * How likely a rank is to be enough, from the open-category cutoffs of the
 * newest year on file. Null when there is no cutoff to compare with.
 */
export function chanceFor(rank: number, cutoffs: CutoffRow[]): Chance | null {
  const general = cutoffs.filter((cutoff) => cutoff.category === "general");
  if (general.length === 0) return null;

  const newest = Math.max(...general.map((cutoff) => cutoff.year));
  // With several exams that year, the most lenient one is the way in.
  const closing = Math.max(
    ...general
      .filter((cutoff) => cutoff.year === newest)
      .map((cutoff) => cutoff.closingRank),
  );

  if (rank <= closing * LIKELY_FACTOR) return "likely";
  if (rank <= closing * POSSIBLE_FACTOR) return "possible";
  return null;
}

/** The highest chance across a college's courses. */
export function bestChance(
  rank: number,
  courses: { cutoffs: CutoffRow[] }[],
): Chance | null {
  let best: Chance | null = null;
  for (const course of courses) {
    const chance = chanceFor(rank, course.cutoffs);
    if (chance === "likely") return "likely";
    if (chance === "possible") best = "possible";
  }
  return best;
}
