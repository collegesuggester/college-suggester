import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import {
  courseAddress,
  type CourseLevelValue,
} from "./course-catalogue-schema";
import { localizedName } from "./format";

/**
 * Reading the course catalogue for the admin panel (CRS-03). The admin sees
 * every field and course — live, hidden and archived — unlike the website.
 */

export type AdminCourseItem = {
  id: string;
  slug: string;
  name: string;
  level: CourseLevelValue;
  visible: boolean;
  archived: boolean;
  /** Live college rows offering it: what gives the public page its colleges. */
  liveOfferings: number;
  /** An overview or career scope is written: enough for a page by itself. */
  hasDescription: boolean;
};

export type AdminCategoryItem = {
  id: string;
  slug: string;
  name: string;
  visible: boolean;
  courses: AdminCourseItem[];
};

const liveOfferings = {
  visibility: "live" as const,
  archivedAt: null,
  university: { visibility: "live" as const },
};

export const getCourseCatalogueForAdmin = cache(
  async (): Promise<{
    categories: AdminCategoryItem[];
    archived: (AdminCourseItem & { categoryName: string })[];
  }> => {
    const rows = await db.courseCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        nameI18n: true,
        visibility: true,
        courses: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            slug: true,
            level: true,
            visibility: true,
            archivedAt: true,
            translations: {
              where: { locale: "en" },
              select: { name: true, overview: true, careerScope: true },
            },
            _count: {
              select: { universityCourses: { where: liveOfferings } },
            },
          },
        },
      },
    });

    const archived: (AdminCourseItem & { categoryName: string })[] = [];
    const categories = rows.map((category) => {
      const categoryName = localizedName(category.nameI18n, "en");
      const courses: AdminCourseItem[] = [];
      for (const course of category.courses) {
        const text = course.translations[0];
        const item: AdminCourseItem = {
          id: course.id,
          slug: course.slug,
          name: text?.name ?? course.slug,
          level: course.level,
          visible: course.visibility === "live",
          archived: course.archivedAt !== null,
          liveOfferings: course._count.universityCourses,
          hasDescription: Boolean(text?.overview || text?.careerScope),
        };
        if (item.archived) archived.push({ ...item, categoryName });
        else courses.push(item);
      }
      return {
        id: category.id,
        slug: category.slug,
        name: categoryName,
        visible: category.visibility === "live",
        courses,
      };
    });

    return { categories, archived };
  },
);

export const getCategoryOptions = cache(
  async (): Promise<{ value: string; label: string }[]> => {
    const categories = await db.courseCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: { slug: true, nameI18n: true },
    });
    return categories.map((category) => ({
      value: category.slug,
      label: localizedName(category.nameI18n, "en"),
    }));
  },
);

export type AdminCourseDetail = NonNullable<
  Awaited<ReturnType<typeof loadCourse>>
>;

async function loadCourse(id: string) {
  const course = await db.course.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      level: true,
      typicalDurationYears: true,
      visibility: true,
      archivedAt: true,
      categoryId: true,
      category: { select: { slug: true, nameI18n: true } },
      translations: { where: { locale: "en" } },
      _count: { select: { universityCourses: { where: liveOfferings } } },
    },
  });
  if (!course) return null;

  // Whether its field keeps a page once this course is archived.
  const otherCourses = await db.course.count({
    where: {
      categoryId: course.categoryId,
      id: { not: course.id },
      archivedAt: null,
      visibility: "live",
    },
  });

  const text = course.translations[0] ?? null;
  const address = courseAddress(course.category.slug, course.slug);

  // Where the page sends people while it is archived.
  const redirect = course.archivedAt
    ? await db.slugRedirect.findUnique({
        where: { fromPath: address },
        select: { toPath: true, hits: true },
      })
    : null;

  return {
    id: course.id,
    slug: course.slug,
    level: course.level,
    typicalDurationYears:
      course.typicalDurationYears === null
        ? null
        : Number(course.typicalDurationYears),
    visible: course.visibility === "live",
    archived: course.archivedAt !== null,
    categorySlug: course.category.slug,
    categoryName: localizedName(course.category.nameI18n, "en"),
    address,
    liveOfferings: course._count.universityCourses,
    hasOtherCourses: otherCourses > 0,
    hasDescription: Boolean(text?.overview || text?.careerScope),
    redirect,
    english: {
      name: text?.name ?? course.slug,
      shortDescription: text?.shortDescription ?? "",
      overview: text?.overview ?? "",
      eligibilitySummary: text?.eligibilitySummary ?? "",
      careerScope: text?.careerScope ?? "",
      admissionProcess: text?.admissionProcess ?? "",
      seoTitle: text?.seoTitle ?? "",
      seoDescription: text?.seoDescription ?? "",
    },
  };
}

export const getCourseForAdmin = cache(
  async (id: string): Promise<AdminCourseDetail | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    return loadCourse(id);
  },
);
