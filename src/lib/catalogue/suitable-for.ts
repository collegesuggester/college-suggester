/**
 * The "Suitable for" line on a college card, in the client's words
 * ("JEE Main / Direct university entrance"). It is worked out from figures the
 * college already publishes — the lowest minimum percentage and the entrance
 * exams — never written by hand and never guessed: a college with no stated
 * minimum gets no marks line, and one with no exams gets no route line.
 * Pure, so the rules are unit-tested.
 */

export type SuitableExam = {
  slug: string;
  kind: "national" | "state" | "university" | "merit";
};

export type SuitableTag =
  | { key: "marks"; percent: number }
  | { key: "jee" }
  | { key: "ownExam" }
  | { key: "counselling" }
  | { key: "merit" };

export function suitableFor(input: {
  minPercent: number | null;
  exams: SuitableExam[];
}): SuitableTag[] {
  const tags: SuitableTag[] = [];

  if (input.minPercent !== null) {
    tags.push({ key: "marks", percent: input.minPercent });
  }

  const has = (test: (exam: SuitableExam) => boolean) => input.exams.some(test);
  if (has((exam) => exam.slug === "jee-main")) tags.push({ key: "jee" });
  if (has((exam) => exam.kind === "university")) tags.push({ key: "ownExam" });
  if (has((exam) => exam.kind === "state")) tags.push({ key: "counselling" });
  if (has((exam) => exam.kind === "merit")) tags.push({ key: "merit" });

  return tags;
}
