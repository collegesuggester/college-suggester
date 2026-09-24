/**
 * The "Suitable for" line on a college card. It is worked out from figures
 * the college already publishes — the lowest minimum percentage and the
 * entrance exams — never written by hand and never guessed: a college with no
 * stated minimum gets no marks line, and one with no exams gets no exam line.
 * Pure, so the rules are unit-tested.
 */

export type SuitableExam = {
  slug: string;
  kind: "national" | "state" | "university" | "merit";
};

export type SuitableTag =
  | { key: "marks"; percent: number }
  | { key: "noJee" }
  | { key: "ownExam" }
  | { key: "merit" };

export function suitableFor(input: {
  minPercent: number | null;
  exams: SuitableExam[];
}): SuitableTag[] {
  const tags: SuitableTag[] = [];

  if (input.minPercent !== null) {
    tags.push({ key: "marks", percent: input.minPercent });
  }

  if (input.exams.length > 0) {
    const needsJee = input.exams.every((exam) => exam.slug === "jee-main");
    const alsoOtherRoute = input.exams.some((exam) => exam.slug !== "jee-main");
    if (!needsJee && alsoOtherRoute) tags.push({ key: "noJee" });
    if (input.exams.some((exam) => exam.kind === "university")) {
      tags.push({ key: "ownExam" });
    }
    if (input.exams.some((exam) => exam.kind === "merit")) {
      tags.push({ key: "merit" });
    }
  }

  return tags;
}
