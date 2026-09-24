import { describe, expect, it } from "vitest";

import { suitableFor } from "./suitable-for";

const jee = { slug: "jee-main", kind: "national" as const };
const own = { slug: "bitsat", kind: "university" as const };
const merit = { slug: "merit-based", kind: "merit" as const };

describe("suitableFor", () => {
  it("says nothing when the college has published nothing", () => {
    expect(suitableFor({ minPercent: null, exams: [] })).toEqual([]);
  });

  it("gives a marks line only from a stated minimum", () => {
    expect(suitableFor({ minPercent: 60, exams: [] })).toEqual([
      { key: "marks", percent: 60 },
    ]);
  });

  it("does not say JEE Main isn't needed when it is the only route", () => {
    expect(suitableFor({ minPercent: null, exams: [jee] })).toEqual([]);
  });

  it("notes another route beside JEE Main, the college's own exam and merit", () => {
    expect(suitableFor({ minPercent: 50, exams: [jee, own, merit] })).toEqual([
      { key: "marks", percent: 50 },
      { key: "noJee" },
      { key: "ownExam" },
      { key: "merit" },
    ]);
  });
});
