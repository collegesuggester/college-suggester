import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import {
  type CourseStats,
  courseStats,
  isCourseListable,
  type OfferingRow,
} from "./course-pages";
import { localizedName } from "./format";
import { pickTranslation } from "./universities";

/**
 * Reading the course catalogue for the public course pages (CRS-01…03).
 * Only live courses in live categories, and only colleges that are live and
 * list the course as live — the same rule as the university pages.
 */

export type CourseLevel = "ug" | "pg" | "diploma" | "integrated" | "phd";

export type CourseSummary = {
  slug: string;
  categorySlug: string;
  name: string;
  shortDescription: string | null;
  level: CourseLevel;
  typicalDurationYears: number | null;
  stats: CourseStats;
};

export type CategorySummary = {
  slug: string;
  name: string;
  courses: CourseSummary[];
};

const liveOffering = {
  visibility: "live" as const,
  archivedAt: null,
  university: { visibility: "live" as const },
};

const offeringSelect = {
  universityId: true,
  totalFee: true,
  minPercentGeneral: true,
  durationYears: true,
  mode: true,
  exams: { select: { entranceExam: { select: { name: true } } } },
} as const;

function toOffering(row: {
  universityId: string;
  totalFee: number;
  minPercentGeneral: { toString(): string } | null;
  durationYears: { toString(): string } | null;
  mode: string;
  exams: { entranceExam: { name: string } }[];
}): OfferingRow {
  return {
    universityId: row.universityId,
    totalFee: row.totalFee,
    minPercentGeneral:
      row.minPercentGeneral === null ? null : Number(row.minPercentGeneral),
    durationYears:
      row.durationYears === null ? null : Number(row.durationYears),
    mode: row.mode,
    exams: row.exams.map((exam) => exam.entranceExam.name),
  };
}

type TranslationRow = {
  locale: string;
  name: string;
  shortDescription: string | null;
  overview: string | null;
  eligibilitySummary: string | null;
  careerScope: string | null;
  admissionProcess: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
};

function hasDescription(text: TranslationRow | undefined) {
  return Boolean(text?.overview || text?.careerScope);
}

/** Every category with the courses that have a page, in the client's order. */
export const getCourseCatalogue = cache(
  async (locale: string): Promise<CategorySummary[]> => {
    const categories = await db.courseCategory.findMany({
      where: { visibility: "live" },
      orderBy: { sortOrder: "asc" },
      select: {
        slug: true,
        nameI18n: true,
        courses: {
          where: { visibility: "live", archivedAt: null },
          orderBy: { sortOrder: "asc" },
          select: {
            slug: true,
            level: true,
            typicalDurationYears: true,
            translations: { where: { locale: { in: [locale, "en"] } } },
            universityCourses: { where: liveOffering, select: offeringSelect },
          },
        },
      },
    });

    return categories
      .map((category) => ({
        slug: category.slug,
        name: localizedName(category.nameI18n, locale),
        courses: category.courses
          .map((course) => {
            const text = pickTranslation(course.translations, locale);
            return {
              course: {
                slug: course.slug,
                categorySlug: category.slug,
                name: text?.name ?? course.slug,
                shortDescription: text?.shortDescription ?? null,
                level: course.level,
                typicalDurationYears:
                  course.typicalDurationYears === null
                    ? null
                    : Number(course.typicalDurationYears),
                stats: courseStats(course.universityCourses.map(toOffering)),
              },
              described: hasDescription(text),
            };
          })
          .filter(({ course, described }) =>
            isCourseListable({
              collegeCount: course.stats.collegeCount,
              hasDescription: described,
            }),
          )
          .map(({ course }) => course),
      }))
      .filter((category) => category.courses.length > 0);
  },
);

export const getCourseCategory = cache(
  async (slug: string, locale: string): Promise<CategorySummary | null> => {
    const catalogue = await getCourseCatalogue(locale);
    return catalogue.find((category) => category.slug === slug) ?? null;
  },
);

export type CourseDetail = CourseSummary & {
  categoryName: string;
  overview: string | null;
  eligibilitySummary: string | null;
  careerScope: string | null;
  admissionProcess: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
};

/**
 * One course's page. `redirectTo` is set when the address names the wrong
 * category — the course moved, or the link was typed — so the page can send
 * people to its one real address.
 */
export const getCourseDetail = cache(
  async (
    categorySlug: string,
    courseSlug: string,
    locale: string,
  ): Promise<
    | { course: CourseDetail; redirectTo: null }
    | { course: null; redirectTo: string }
    | null
  > => {
    const course = await db.course.findFirst({
      where: {
        slug: courseSlug,
        visibility: "live",
        archivedAt: null,
        category: { visibility: "live" },
      },
      select: {
        slug: true,
        level: true,
        typicalDurationYears: true,
        category: { select: { slug: true, nameI18n: true } },
        translations: { where: { locale: { in: [locale, "en"] } } },
        universityCourses: { where: liveOffering, select: offeringSelect },
      },
    });
    if (!course) return null;

    const text = pickTranslation(course.translations, locale);
    const stats = courseStats(course.universityCourses.map(toOffering));
    if (
      !isCourseListable({
        collegeCount: stats.collegeCount,
        hasDescription: hasDescription(text),
      })
    ) {
      return null;
    }
    if (course.category.slug !== categorySlug) {
      return {
        course: null,
        redirectTo: `/courses/${course.category.slug}/${course.slug}`,
      };
    }

    return {
      redirectTo: null,
      course: {
        slug: course.slug,
        categorySlug: course.category.slug,
        categoryName: localizedName(course.category.nameI18n, locale),
        name: text?.name ?? course.slug,
        shortDescription: text?.shortDescription ?? null,
        level: course.level,
        typicalDurationYears:
          course.typicalDurationYears === null
            ? null
            : Number(course.typicalDurationYears),
        stats,
        overview: text?.overview ?? null,
        eligibilitySummary: text?.eligibilitySummary ?? null,
        careerScope: text?.careerScope ?? null,
        admissionProcess: text?.admissionProcess ?? null,
        seoTitle: text?.seoTitle ?? null,
        seoDescription: text?.seoDescription ?? null,
      },
    };
  },
);

/** Where a course's page is, for linking to it from a university page. */
export const getCoursePagePaths = cache(
  async (locale: string): Promise<Map<string, string>> => {
    const catalogue = await getCourseCatalogue(locale);
    return new Map(
      catalogue.flatMap((category) =>
        category.courses.map((course) => [
          course.slug,
          `/courses/${category.slug}/${course.slug}`,
        ]),
      ),
    );
  },
);
