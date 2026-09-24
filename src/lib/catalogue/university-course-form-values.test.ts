import { describe, expect, it } from "vitest";

import {
  courseFormValues,
  EMPTY_COURSE_FORM,
  type SavedUniversityCourse,
} from "./university-course-form-values";
import { parseUniversityCourse } from "./university-course-schema";

const saved: SavedUniversityCourse = {
  course: { slug: "btech-cse" },
  specialisation: "AI and ML",
  durationYears: { toString: () => "4.0" },
  mode: "full_time",
  totalFee: 1_600_000,
  totalFeeMax: 1_800_000,
  feeIsStartingFrom: false,
  feePerYear: 400_000,
  applicationFee: 1_500,
  minPercentGeneral: { toString: () => "60.00" },
  minPercentReserved: { toString: () => "55.50" },
  requiredSubjects: "Physics, Chemistry, Maths",
  directAdmission: "yes",
  seats: 120,
  admissionStatus: "open",
  applicationLastDate: new Date("2027-04-30T00:00:00Z"),
  placementPercent: { toString: () => "88.00" },
  averagePackageLpa: null,
  isPopular: true,
  dataSourceUrl: "https://example.ac.in/fees",
  lastVerifiedOn: new Date("2026-09-01T00:00:00Z"),
  examSlugs: ["jee-main"],
  english: { eligibilityText: "10+2 with PCM.", feeNotes: null },
};

describe("courseFormValues", () => {
  it("shows decimals without trailing zeros", () => {
    const values = courseFormValues(saved);
    expect(values.durationYears).toBe("4");
    expect(values.minPercentReserved).toBe("55.5");
  });

  it("shows dates as calendar days", () => {
    const values = courseFormValues(saved);
    expect(values.applicationLastDate).toBe("2027-04-30");
    expect(values.lastVerifiedOn).toBe("2026-09-01");
  });

  it("round-trips: saving it unchanged keeps every value", () => {
    const parsed = parseUniversityCourse(courseFormValues(saved));
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
    const values = parsed.values;

    expect(values.totalFee).toBe(1_600_000);
    expect(values.totalFeeMax).toBe(1_800_000);
    expect(values.feeIsStartingFrom).toBe(false);
    expect(values.minPercentReserved).toBe(55.5);
    expect(values.specialisation).toBe("AI and ML");
    expect(values.exams).toEqual(["jee-main"]);
    expect(values.isPopular).toBe(true);
    expect(values.averagePackageLpa).toBeNull();
    expect(values.eligibilityText).toBe("10+2 with PCM.");
  });

  it("covers every field of the form", () => {
    expect(Object.keys(courseFormValues(saved)).sort()).toEqual(
      Object.keys(EMPTY_COURSE_FORM).sort(),
    );
  });
});
