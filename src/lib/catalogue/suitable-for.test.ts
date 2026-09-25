import { describe, expect, it } from "vitest";

import { suitableFor } from "./suitable-for";

const jee = { slug: "jee-main", kind: "national" as const };
const own = { slug: "kiitee", kind: "university" as const };
const merit = { slug: "merit-based", kind: "merit" as const };
const state = { slug: "kcet", kind: "state" as const };

describe("suitableFor", () => {
  it("says nothing when the college has published nothing", () => {
    expect(suitableFor({ minPercent: null, exams: [] })).toEqual([]);
  });

  it("gives a marks line only from a stated minimum", () => {
    expect(suitableFor({ minPercent: 60, exams: [] })).toEqual([
      { key: "marks", percent: 60 },
    ]);
  });

  it("names each route the college accepts", () => {
    expect(suitableFor({ minPercent: null, exams: [jee] })).toEqual([
      { key: "jee" },
    ]);
    expect(suitableFor({ minPercent: null, exams: [own] })).toEqual([
      { key: "ownExam" },
    ]);
    expect(suitableFor({ minPercent: null, exams: [state] })).toEqual([
      { key: "counselling" },
    ]);
  });

  it("lists every route in a fixed order, after the marks", () => {
    expect(suitableFor({ minPercent: 50, exams: [merit, own, jee] })).toEqual([
      { key: "marks", percent: 50 },
      { key: "jee" },
      { key: "ownExam" },
      { key: "merit" },
    ]);
  });
});
