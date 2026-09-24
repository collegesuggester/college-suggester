import type { UniversityCourseField } from "./university-course-schema";

/**
 * A saved course row, turned back into what the course form shows — the
 * reverse of parseUniversityCourse. Pure and unit-tested: a field that
 * didn't round-trip would be silently wiped on the next save.
 */

type Numberish = number | { toString(): string } | null;

export type SavedUniversityCourse = {
  course: { slug: string };
  specialisation: string;
  durationYears: Numberish;
  mode: string;
  totalFee: number;
  totalFeeMax: number | null;
  feeIsStartingFrom: boolean;
  feePerYear: number | null;
  applicationFee: number | null;
  minPercentGeneral: Numberish;
  minPercentReserved: Numberish;
  requiredSubjects: string | null;
  directAdmission: string;
  seats: number | null;
  admissionStatus: string | null;
  applicationLastDate: Date | null;
  placementPercent: Numberish;
  averagePackageLpa: Numberish;
  isPopular: boolean;
  dataSourceUrl: string | null;
  lastVerifiedOn: Date | null;
  examSlugs: string[];
  english: { eligibilityText: string | null; feeNotes: string | null } | null;
};

/** Everything but the exams is one text value; exams are a list of slugs. */
export type CourseFormValues = Record<
  Exclude<UniversityCourseField, "exams">,
  string
> & { exams: string[] };

export const EMPTY_COURSE_FORM: CourseFormValues = {
  courseSlug: "",
  specialisation: "",
  durationYears: "",
  mode: "full_time",
  totalFee: "",
  totalFeeMax: "",
  feeIsStartingFrom: "",
  feePerYear: "",
  applicationFee: "",
  minPercentGeneral: "",
  minPercentReserved: "",
  requiredSubjects: "",
  directAdmission: "no",
  seats: "",
  admissionStatus: "",
  applicationLastDate: "",
  placementPercent: "",
  averagePackageLpa: "",
  isPopular: "",
  dataSourceUrl: "",
  lastVerifiedOn: "",
  eligibilityText: "",
  feeNotes: "",
  exams: [],
};

const number = (value: Numberish) =>
  value === null ? "" : String(Number(value.toString()));
const day = (value: Date | null) =>
  value ? value.toISOString().slice(0, 10) : "";

export function courseFormValues(row: SavedUniversityCourse): CourseFormValues {
  return {
    courseSlug: row.course.slug,
    specialisation: row.specialisation,
    durationYears: number(row.durationYears),
    mode: row.mode,
    totalFee: String(row.totalFee),
    totalFeeMax: number(row.totalFeeMax),
    feeIsStartingFrom: row.feeIsStartingFrom ? "on" : "",
    feePerYear: number(row.feePerYear),
    applicationFee: number(row.applicationFee),
    minPercentGeneral: number(row.minPercentGeneral),
    minPercentReserved: number(row.minPercentReserved),
    requiredSubjects: row.requiredSubjects ?? "",
    directAdmission: row.directAdmission,
    seats: number(row.seats),
    admissionStatus: row.admissionStatus ?? "",
    applicationLastDate: day(row.applicationLastDate),
    placementPercent: number(row.placementPercent),
    averagePackageLpa: number(row.averagePackageLpa),
    isPopular: row.isPopular ? "on" : "",
    dataSourceUrl: row.dataSourceUrl ?? "",
    lastVerifiedOn: day(row.lastVerifiedOn),
    eligibilityText: row.english?.eligibilityText ?? "",
    feeNotes: row.english?.feeNotes ?? "",
    exams: row.examSlugs,
  };
}
