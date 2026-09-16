import { describe, expect, it } from "vitest";

import { bestMatch, DEFAULT_THRESHOLDS, matchCourse } from "./match";

function match(input: Partial<Parameters<typeof matchCourse>[0]> = {}) {
  return matchCourse({
    studentPercent: 80,
    minPercent: 75,
    totalFee: 200000,
    budgetMax: 300000,
    ...input,
  });
}

describe("matchCourse", () => {
  it("is a good match when the student is over the cut-off and inside budget", () => {
    expect(match()).toBe("good");
  });

  it("is a good match exactly on the cut-off", () => {
    expect(match({ studentPercent: 75, minPercent: 75 })).toBe("good");
  });

  it("is a moderate match just below the cut-off", () => {
    expect(match({ studentPercent: 71, minPercent: 75 })).toBe("moderate");
    expect(match({ studentPercent: 70, minPercent: 75 })).toBe("moderate");
  });

  it("is not a match well below the cut-off", () => {
    expect(match({ studentPercent: 69, minPercent: 75 })).toBeNull();
  });

  it("never matches a course with no cut-off on file, rather than guessing", () => {
    expect(match({ minPercent: null })).toBeNull();
  });

  it("stays cautious when the student didn't give their marks", () => {
    expect(match({ studentPercent: null })).toBe("moderate");
  });

  it("is a moderate match when the fee is a little over budget", () => {
    expect(match({ totalFee: 350000, budgetMax: 300000 })).toBe("moderate");
    expect(match({ totalFee: 360000, budgetMax: 300000 })).toBe("moderate");
  });

  it("is not a match when the fee is far over budget", () => {
    expect(match({ totalFee: 361000, budgetMax: 300000 })).toBeNull();
  });

  it("ignores budget when the student didn't set one", () => {
    expect(match({ totalFee: 5000000, budgetMax: null })).toBe("good");
  });

  it("stays cautious when the fee isn't on file", () => {
    expect(match({ totalFee: null, budgetMax: 300000 })).toBe("moderate");
  });

  it("is only a good match when both answers are good", () => {
    expect(match({ studentPercent: 71, totalFee: 100000 })).toBe("moderate");
    expect(match({ studentPercent: 90, totalFee: 350000 })).toBe("moderate");
  });

  it("uses the client's own thresholds when they change them", () => {
    const strict = { goodMarginPercent: 0, budgetOverrunPercent: 0 };
    expect(
      matchCourse(
        {
          ...{ studentPercent: 74, minPercent: 75, totalFee: 1, budgetMax: 1 },
        },
        strict,
      ),
    ).toBeNull();

    const generous = { goodMarginPercent: 20, budgetOverrunPercent: 50 };
    expect(
      matchCourse(
        {
          studentPercent: 60,
          minPercent: 75,
          totalFee: 440000,
          budgetMax: 300000,
        },
        generous,
      ),
    ).toBe("moderate");
  });

  it("ships with the thresholds the client agreed", () => {
    expect(DEFAULT_THRESHOLDS).toEqual({
      goodMarginPercent: 5,
      budgetOverrunPercent: 20,
    });
  });
});

describe("bestMatch", () => {
  it("shows a college on the strength of its best course", () => {
    expect(bestMatch(["moderate", "good", null])).toBe("good");
  });

  it("falls back to moderate", () => {
    expect(bestMatch([null, "moderate"])).toBe("moderate");
  });

  it("leaves out a college with nothing matching", () => {
    expect(bestMatch([null, null])).toBeNull();
    expect(bestMatch([])).toBeNull();
  });
});
