import { describe, expect, it } from "vitest";

import {
  courseLiveBlockers,
  parseUniversityCourse,
} from "./university-course-schema";
import { todayInIndia } from "./university-schema";

const minimal = {
  courseSlug: "btech-cse",
  durationYears: "4",
  mode: "full_time",
  totalFee: "12,00,000",
  directAdmission: "no",
};

function valuesFor(overrides: Record<string, unknown> = {}) {
  const result = parseUniversityCourse({ ...minimal, ...overrides });
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.values;
}

function errorsFor(overrides: Record<string, unknown>) {
  const result = parseUniversityCourse({ ...minimal, ...overrides });
  if (result.ok) throw new Error("expected errors");
  return result.errors as Record<string, string>;
}

describe("parseUniversityCourse: the minimum", () => {
  it("accepts a course, duration, mode and total fee", () => {
    const values = valuesFor();
    expect(values.courseSlug).toBe("btech-cse");
    expect(values.totalFee).toBe(1_200_000);
    expect(values.durationYears).toBe(4);
    expect(values.specialisation).toBe("");
    expect(values.exams).toEqual([]);
    expect(values.admissionStatus).toBeNull();
  });

  it("says a missing fee is missing, and a wrong one is wrong", () => {
    expect(errorsFor({ totalFee: "" }).totalFee).toBe("Total fee is required.");
    expect(errorsFor({ totalFee: "about 12 lakh" }).totalFee).toBe(
      "Total fee must be a number.",
    );
  });

  it.each([
    ["courseSlug", "", "Choose the course."],
    ["durationYears", "", "Duration is required."],
    ["mode", "", "Choose how it is taught."],
  ])("needs %s", (field, value, message) => {
    expect(errorsFor({ [field]: value })[field]).toBe(message);
  });
});

describe("parseUniversityCourse: the database's rules", () => {
  it.each([
    [{ durationYears: "0" }, "durationYears", /more than 0/],
    [{ durationYears: "3.3" }, "durationYears", /half years/],
    [{ durationYears: "12" }, "durationYears", /more than 10/],
    [{ totalFee: "-5" }, "totalFee", /less than 0/],
    [{ totalFee: "1200000.50" }, "totalFee", /whole number/],
    [{ minPercentGeneral: "101" }, "minPercentGeneral", /more than 100/],
    [{ placementPercent: "-1" }, "placementPercent", /less than 0/],
    [{ seats: "12.5" }, "seats", /whole number/],
    [{ exams: ["JEE Main"] }, "exams", /valid exams/],
  ])("%o → %s", (overrides, field, message) => {
    expect(errorsFor(overrides)[field]).toMatch(message);
  });

  it("accepts half years", () => {
    expect(valuesFor({ durationYears: "1.5" }).durationYears).toBe(1.5);
  });

  it("refuses a reserved minimum above the general one", () => {
    expect(
      errorsFor({ minPercentGeneral: "60", minPercentReserved: "65" })
        .minPercentReserved,
    ).toMatch(/can't be above the general/);
  });

  it("takes a fee range, or a “starting from” fee", () => {
    const range = valuesFor({
      totalFee: "22,00,000",
      totalFeeMax: "25,00,000",
    });
    expect(range.totalFeeMax).toBe(2_500_000);
    expect(range.feeIsStartingFrom).toBe(false);

    const open = valuesFor({ totalFee: "16,00,000", feeIsStartingFrom: "on" });
    expect(open.feeIsStartingFrom).toBe(true);
    expect(open.totalFeeMax).toBeNull();
  });

  it("refuses a highest fee below the total, and a top on a “starting from” fee", () => {
    expect(
      errorsFor({ totalFee: "2200000", totalFeeMax: "2000000" }).totalFeeMax,
    ).toMatch(/can't be below/);
    expect(
      errorsFor({
        totalFee: "1600000",
        totalFeeMax: "1800000",
        feeIsStartingFrom: "on",
      }).totalFeeMax,
    ).toMatch(/starting from/);
  });

  it("refuses a yearly fee above the total", () => {
    expect(
      errorsFor({ totalFee: "300000", feePerYear: "400000" }).feePerYear,
    ).toMatch(/more than the total/);
  });

  it("refuses a check date in the future", () => {
    expect(errorsFor({ lastVerifiedOn: "2999-01-01" }).lastVerifiedOn).toMatch(
      /future/,
    );
  });
});

describe("parseUniversityCourse: tidying", () => {
  it("reads one exam or several, without repeats", () => {
    expect(valuesFor({ exams: "jee-main" }).exams).toEqual(["jee-main"]);
    expect(
      valuesFor({ exams: ["jee-main", "kiitee", "jee-main"] }).exams,
    ).toEqual(["jee-main", "kiitee"]);
  });

  it("adds https:// to a source typed without it", () => {
    expect(valuesFor({ dataSourceUrl: "kiit.ac.in/fees" }).dataSourceUrl).toBe(
      "https://kiit.ac.in/fees",
    );
  });

  it("reads a ticked 'popular' box", () => {
    expect(valuesFor({ isPopular: "on" }).isPopular).toBe(true);
    expect(valuesFor().isPopular).toBe(false);
  });

  it("accepts today as the check date", () => {
    expect(valuesFor({ lastVerifiedOn: todayInIndia() }).lastVerifiedOn).toBe(
      todayInIndia(),
    );
  });
});

describe("courseLiveBlockers", () => {
  const ready = {
    lastVerifiedOn: "2026-09-01",
    dataSourceUrl: "https://kiit.ac.in/fees",
    archivedAt: null,
  };

  it("lets a checked course go live", () => {
    expect(courseLiveBlockers(ready)).toEqual([]);
  });

  it("needs the date the fees were checked and where from", () => {
    expect(
      courseLiveBlockers({
        ...ready,
        lastVerifiedOn: null,
        dataSourceUrl: null,
      }),
    ).toHaveLength(2);
  });

  it("won't put an archived course back on the site", () => {
    expect(courseLiveBlockers({ ...ready, archivedAt: new Date() })[0]).toMatch(
      /archived/,
    );
  });
});
