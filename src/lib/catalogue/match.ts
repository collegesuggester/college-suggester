/**
 * "Find colleges for my percentage" (HOME-07, R4).
 *
 * Two questions decide a match: can the student get in, and can the family
 * afford it. Both are answered from data the client entered — a course with no
 * minimum percentage on file is never matched, because guessing whether a
 * student qualifies is the one mistake this feature must not make.
 *
 * Everything the student sees is labelled indicative; the counsellor confirms.
 * Pure, so the rules are unit-tested.
 */

export type MatchLabel = "good" | "moderate";

export type MatchThresholds = {
  /** How far below the cut-off still counts as worth a conversation. */
  goodMarginPercent: number;
  /** How far over budget still counts as worth a conversation. */
  budgetOverrunPercent: number;
};

export const DEFAULT_THRESHOLDS: MatchThresholds = {
  goodMarginPercent: 5,
  budgetOverrunPercent: 20,
};

export type MatchInput = {
  /** What the student scored; null when they didn't say. */
  studentPercent: number | null;
  /** The course's minimum, or null when the client hasn't entered one. */
  minPercent: number | null;
  totalFee: number | null;
  /** The top of the student's budget band, or null for "any budget". */
  budgetMax: number | null;
};

/** Worse of the two answers: a course is only a good match if both are. */
function combine(
  a: MatchLabel | null,
  b: MatchLabel | null,
): MatchLabel | null {
  if (a === null || b === null) return null;
  return a === "good" && b === "good" ? "good" : "moderate";
}

function percentMatch(
  studentPercent: number | null,
  minPercent: number | null,
  margin: number,
): MatchLabel | null {
  // No cut-off on file: never matched, rather than assumed to be fine.
  if (minPercent === null) return null;
  // The student didn't tell us their marks, so eligibility can't be ruled out.
  if (studentPercent === null) return "moderate";

  if (studentPercent >= minPercent) return "good";
  return studentPercent >= minPercent - margin ? "moderate" : null;
}

function budgetMatch(
  totalFee: number | null,
  budgetMax: number | null,
  overrunPercent: number,
): MatchLabel | null {
  if (budgetMax === null) return "good"; // no budget given, nothing to fail
  if (totalFee === null) return "moderate"; // fee unknown: worth asking about

  if (totalFee <= budgetMax) return "good";
  return totalFee <= budgetMax * (1 + overrunPercent / 100) ? "moderate" : null;
}

/** How well one course at one college fits, or null when it doesn't. */
export function matchCourse(
  input: MatchInput,
  thresholds: MatchThresholds = DEFAULT_THRESHOLDS,
): MatchLabel | null {
  return combine(
    percentMatch(
      input.studentPercent,
      input.minPercent,
      thresholds.goodMarginPercent,
    ),
    budgetMatch(
      input.totalFee,
      input.budgetMax,
      thresholds.budgetOverrunPercent,
    ),
  );
}

/**
 * A college's own label is its best matching course: one strong option is
 * enough reason to show the college.
 */
export function bestMatch(labels: (MatchLabel | null)[]): MatchLabel | null {
  if (labels.includes("good")) return "good";
  return labels.includes("moderate") ? "moderate" : null;
}
