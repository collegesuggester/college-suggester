import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import { localizedName } from "./format";

/**
 * Reading a university's courses and fees for the admin panel (ADM-02).
 * The admin sees every row — Live, Hidden and Archived — unlike the website.
 */

export type AdminCourseRow = {
  id: string;
  courseName: string;
  specialisation: string;
  durationYears: number;
  mode: string;
  totalFee: number;
  minPercentGeneral: number | null;
  isPopular: boolean;
  visibility: "live" | "hidden";
  archived: boolean;
  lastVerifiedOn: Date | null;
};

function englishName(translations: { locale: string; name: string }[]) {
  return translations.find((row) => row.locale === "en")?.name ?? "";
}

export const listUniversityCoursesForAdmin = cache(
  async (universityId: string): Promise<AdminCourseRow[]> => {
    const rows = await db.universityCourse.findMany({
      where: { universityId },
      select: {
        id: true,
        specialisation: true,
        durationYears: true,
        mode: true,
        totalFee: true,
        minPercentGeneral: true,
        isPopular: true,
        visibility: true,
        archivedAt: true,
        lastVerifiedOn: true,
        course: {
          select: {
            sortOrder: true,
            translations: { select: { locale: true, name: true } },
          },
        },
      },
    });

    return (
      rows
        // Archived last; then the catalogue's own course order.
        .sort(
          (a, b) =>
            Number(a.archivedAt !== null) - Number(b.archivedAt !== null) ||
            a.course.sortOrder - b.course.sortOrder ||
            a.specialisation.localeCompare(b.specialisation, "en"),
        )
        .map((row) => ({
          id: row.id,
          courseName: englishName(row.course.translations),
          specialisation: row.specialisation,
          durationYears: Number(row.durationYears),
          mode: row.mode,
          totalFee: row.totalFee,
          minPercentGeneral:
            row.minPercentGeneral === null
              ? null
              : Number(row.minPercentGeneral),
          isPopular: row.isPopular,
          visibility: row.visibility,
          archived: row.archivedAt !== null,
          lastVerifiedOn: row.lastVerifiedOn,
        }))
    );
  },
);

export type AdminUniversityCourse = NonNullable<
  Awaited<ReturnType<typeof loadUniversityCourse>>
>;

async function loadUniversityCourse(universityId: string, id: string) {
  const row = await db.universityCourse.findFirst({
    where: { id, universityId },
    include: {
      course: {
        select: {
          slug: true,
          translations: { select: { locale: true, name: true } },
        },
      },
      translations: { where: { locale: "en" } },
      exams: { select: { entranceExam: { select: { slug: true } } } },
    },
  });
  if (!row) return null;
  return {
    ...row,
    courseName: englishName(row.course.translations),
    english: row.translations[0] ?? null,
    examSlugs: row.exams.map((exam) => exam.entranceExam.slug),
  };
}

export const getUniversityCourseForAdmin = cache(
  async (
    universityId: string,
    id: string,
  ): Promise<AdminUniversityCourse | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    return loadUniversityCourse(universityId, id);
  },
);

export type CourseChoiceGroup = {
  category: string;
  courses: { value: string; label: string }[];
};

/** Every catalogue course, grouped by category, for the course picker. */
export const getCourseChoices = cache(
  async (): Promise<CourseChoiceGroup[]> => {
    const categories = await db.courseCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        nameI18n: true,
        courses: {
          where: { archivedAt: null },
          orderBy: { sortOrder: "asc" },
          select: {
            slug: true,
            translations: { select: { locale: true, name: true } },
          },
        },
      },
    });

    return categories
      .map((category) => ({
        category: localizedName(category.nameI18n, "en"),
        courses: category.courses
          .map((course) => ({
            value: course.slug,
            label: englishName(course.translations),
          }))
          .filter((course) => course.label),
      }))
      .filter((group) => group.courses.length > 0);
  },
);

/** Entrance exams, for the "Accepted exams" checkboxes. */
export const getExamChoices = cache(
  async (): Promise<{ value: string; label: string }[]> => {
    const exams = await db.entranceExam.findMany({
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
    });
    return exams.map((exam) => ({ value: exam.slug, label: exam.name }));
  },
);
