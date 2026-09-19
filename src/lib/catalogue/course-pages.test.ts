import { describe, expect, it } from "vitest";

import {
  courseStats,
  durationRange,
  isCourseListable,
  type OfferingRow,
  percentRange,
} from "./course-pages";

function row(overrides: Partial<OfferingRow> = {}): OfferingRow {
  return {
    universityId: "u1",
    totalFee: 1_200_000,
    minPercentGeneral: 60,
    durationYears: 4,
    mode: "full_time",
    exams: [],
    ...overrides,
  };
}

describe("courseStats", () => {
  it("summarises what the colleges publish", () => {
    const stats = courseStats([
      row({
        universityId: "u1",
        totalFee: 1_600_000,
        minPercentGeneral: 60,
        exams: ["JEE Main"],
      }),
      row({
        universityId: "u2",
        totalFee: 800_000,
        minPercentGeneral: 50,
        exams: ["KIITEE", "JEE Main"],
      }),
    ]);
    expect(stats).toMatchObject({
      collegeCount: 2,
      feeMin: 800_000,
      feeMax: 1_600_000,
      percentMin: 50,
      percentMax: 60,
      exams: ["JEE Main", "KIITEE"],
    });
  });

  it("counts a college once, even with several specialisations", () => {
    expect(
      courseStats([row({ universityId: "u1" }), row({ universityId: "u1" })])
        .collegeCount,
    ).toBe(1);
  });

  it("leaves a figure out when no college published it — never a guess", () => {
    const stats = courseStats([row({ minPercentGeneral: null })]);
    expect(stats.percentMin).toBeNull();
    expect(stats.percentMax).toBeNull();
  });

  it("lists modes in a fixed order, full-time first", () => {
    expect(
      courseStats([row({ mode: "online" }), row({ mode: "full_time" })]).modes,
    ).toEqual(["full_time", "online"]);
  });

  it("is empty for a course nobody offers yet", () => {
    expect(courseStats([])).toMatchObject({
      collegeCount: 0,
      feeMin: null,
      exams: [],
    });
  });
});

describe("isCourseListable", () => {
  it("lists a course some college offers", () => {
    expect(isCourseListable({ collegeCount: 1, hasDescription: false })).toBe(
      true,
    );
  });

  it("lists a course with a description, even before any college", () => {
    expect(isCourseListable({ collegeCount: 0, hasDescription: true })).toBe(
      true,
    );
  });

  it("doesn't make an empty page", () => {
    expect(isCourseListable({ collegeCount: 0, hasDescription: false })).toBe(
      false,
    );
  });
});

describe("ranges", () => {
  it("shows a single value or a range", () => {
    expect(durationRange(4, 4)).toBe("4");
    expect(durationRange(1.5, 2)).toBe("1.5–2");
    expect(percentRange(60, 60)).toBe("60%");
    expect(percentRange(50, 75.5)).toBe("50–75.5%");
  });

  it("shows nothing when nothing is known", () => {
    expect(durationRange(null, null)).toBeNull();
    expect(percentRange(null, null)).toBeNull();
  });
});
