"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { Prisma } from "@/generated/prisma/client";
import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import {
  courseAddress,
  courseArchiveRedirectOptions,
  type CourseErrors,
  isCourseRedirectTarget,
  parseCategory,
  parseCourse,
  slugFor,
} from "./course-catalogue-schema";
import { localizedName } from "./format";
import { moveInOrder } from "./university-extras-schema";

/**
 * Changing the course catalogue from the admin panel (CRS-03).
 *
 * - A course or field's web address is fixed when it is created: it is in
 *   links, Google and students' bookmarks. Its name, field, level and text
 *   can all change; a course moved to another field is still found — its
 *   old address redirects to the new one.
 * - New courses start Hidden. A live course has a page as soon as a live
 *   college offers it or it has an overview (see pageStatus).
 * - Nothing is deleted: "delete" is Archive, which takes the page off the
 *   site and sends its address to the field or the course list.
 */

export type CatalogueState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

const NOT_ALLOWED: CatalogueState = {
  status: "error",
  message: "You can't edit the course catalogue.",
};
const GONE: CatalogueState = {
  status: "error",
  message: "That no longer exists. Reload the page.",
};
const FIX_FIELDS = "Please fix the highlighted fields.";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formObject(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

/** A course as its form sees it, for the activity log. */
async function courseSnapshot(id: string) {
  const row = await db.course.findUnique({
    where: { id },
    select: {
      slug: true,
      level: true,
      typicalDurationYears: true,
      category: { select: { slug: true } },
      translations: { where: { locale: "en" } },
    },
  });
  if (!row) return null;
  const text = row.translations[0];
  return {
    name: text?.name ?? row.slug,
    values: {
      categorySlug: row.category.slug,
      level: row.level,
      typicalDurationYears: row.typicalDurationYears,
      name: text?.name ?? null,
      shortDescription: text?.shortDescription ?? null,
      overview: text?.overview ?? null,
      eligibilitySummary: text?.eligibilitySummary ?? null,
      careerScope: text?.careerScope ?? null,
      admissionProcess: text?.admissionProcess ?? null,
      seoTitle: text?.seoTitle ?? null,
      seoDescription: text?.seoDescription ?? null,
    },
  };
}

async function logCourse(
  id: string,
  action: AuditAction,
  summary: (name: string) => string,
  changes?: Record<string, unknown>,
) {
  const name = (await courseSnapshot(id))?.name ?? "a course";
  await audit({
    action,
    entityType: "course",
    entityId: id,
    entityLabel: name,
    summary: summary(name),
    changes: changes ?? null,
  });
}

async function logCategory(
  id: string | null,
  action: AuditAction,
  summary: string,
) {
  const row = id
    ? await db.courseCategory.findUnique({
        where: { id },
        select: { nameI18n: true },
      })
    : null;
  await audit({
    action,
    entityType: "course_category",
    entityId: id,
    entityLabel: row ? localizedName(row.nameI18n, "en") : null,
    summary,
  });
}

function refresh(id?: string) {
  revalidatePath("/admin/courses");
  if (id) revalidatePath(`/admin/courses/${id}`);
}

function englishText(values: {
  name: string;
  shortDescription: string | null;
  overview: string | null;
  eligibilitySummary: string | null;
  careerScope: string | null;
  admissionProcess: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}) {
  return {
    name: values.name,
    shortDescription: values.shortDescription,
    overview: values.overview,
    eligibilitySummary: values.eligibilitySummary,
    careerScope: values.careerScope,
    admissionProcess: values.admissionProcess,
    seoTitle: values.seoTitle,
    seoDescription: values.seoDescription,
    translationStatus: "reviewed" as const,
  };
}

// ------------------------------------------------------------------ Course

export async function saveCourse(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id") || null;
  const parsed = parseCourse(formObject(formData), id === null);
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }
  const values = parsed.values;

  const category = await db.courseCategory.findUnique({
    where: { slug: values.categorySlug },
    select: { id: true },
  });
  if (!category) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: { categorySlug: "Choose the field this course belongs to." },
    };
  }

  const current = id
    ? await db.course.findUnique({
        where: { id },
        select: { id: true, categoryId: true, archivedAt: true },
      })
    : null;
  if (id && !current) return GONE;

  // An archived course's redirect points at its field: restore it before it
  // moves, so the redirect can't be left pointing at the wrong address.
  if (current?.archivedAt && current.categoryId !== category.id) {
    const errors: CourseErrors = {
      categorySlug: "Restore the course before moving it to another field.",
    };
    return { status: "error", message: FIX_FIELDS, errors };
  }

  const before = current ? await courseSnapshot(current.id) : null;

  let savedId: string;
  if (current) {
    const moved = current.categoryId !== category.id;
    await db.$transaction(async (tx) => {
      await tx.course.update({
        where: { id: current.id },
        data: {
          categoryId: category.id,
          level: values.level,
          typicalDurationYears: values.typicalDurationYears,
          ...(moved
            ? { sortOrder: await nextCourseOrder(tx, category.id) }
            : {}),
        },
      });
      await tx.courseTranslation.upsert({
        where: { courseId_locale: { courseId: current.id, locale: "en" } },
        update: englishText(values),
        create: { courseId: current.id, locale: "en", ...englishText(values) },
      });
    });
    savedId = current.id;
  } else {
    const slug = slugFor(values.slug, values.name);
    if (!slug) {
      return {
        status: "error",
        message: FIX_FIELDS,
        errors: { slug: "Give the course a web address in English letters." },
      };
    }
    const clash = await db.course.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (clash) {
      return {
        status: "error",
        message: FIX_FIELDS,
        errors: {
          slug: `A course already uses the web address “${slug}”. Choose a different one.`,
        },
      };
    }

    savedId = await db.$transaction(async (tx) => {
      const created = await tx.course.create({
        data: {
          slug,
          categoryId: category.id,
          level: values.level,
          typicalDurationYears: values.typicalDurationYears,
          sortOrder: await nextCourseOrder(tx, category.id),
          // New courses start hidden: nobody sees a half-written page.
          visibility: "hidden",
          translations: {
            create: { locale: "en", ...englishText(values) },
          },
        },
        select: { id: true },
      });
      return created.id;
    });
  }

  refresh(savedId);
  const changes = changedFields(
    before?.values ?? null,
    {
      categorySlug: values.categorySlug,
      level: values.level,
      typicalDurationYears: values.typicalDurationYears,
      ...englishText(values),
    },
    { omit: ["translationStatus"] },
  );
  if (!current) {
    await logCourse(
      savedId,
      "course.create",
      (name) => `Added the course ${name} (hidden).`,
    );
  } else if (Object.keys(changes).length > 0) {
    await logCourse(
      savedId,
      "course.update",
      (name) => `Edited the course ${name}: ${describeFields(changes)}.`,
      changes,
    );
  }
  if (!current) redirect(`/admin/courses/${savedId}?created=1` as Route);
  return { status: "saved", message: "Saved." };
}

async function nextCourseOrder(
  tx: Prisma.TransactionClient,
  categoryId: string,
) {
  const last = await tx.course.aggregate({
    where: { categoryId },
    _max: { sortOrder: true },
  });
  return (last._max.sortOrder ?? -1) + 1;
}

export async function setCourseVisibility(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id");
  const visibility = text(formData, "visibility");
  if (visibility !== "live" && visibility !== "hidden") {
    return { status: "error", message: "Choose Live or Hidden." };
  }

  const course = await db.course.findUnique({
    where: { id },
    select: { archivedAt: true, visibility: true },
  });
  if (!course) return GONE;
  if (course.archivedAt) {
    return { status: "error", message: "It is archived. Restore it first." };
  }

  await db.course.update({ where: { id }, data: { visibility } });
  refresh(id);
  if (course.visibility !== visibility) {
    await logCourse(
      id,
      visibility === "live" ? "course.publish" : "course.hide",
      (name) =>
        visibility === "live"
          ? `Made the course ${name} live.`
          : `Hid the course ${name}.`,
      { visibility: { from: course.visibility, to: visibility } },
    );
  }
  return {
    status: "saved",
    message:
      visibility === "live"
        ? "It's live: it has a page as soon as a live college offers it or it has an overview."
        : "It's hidden: its page is gone, and colleges that offer it keep showing it.",
  };
}

export async function archiveCourse(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id");
  const target = text(formData, "redirectTo");

  const course = await db.course.findUnique({
    where: { id },
    select: {
      slug: true,
      archivedAt: true,
      categoryId: true,
      category: { select: { slug: true, nameI18n: true } },
    },
  });
  if (!course) return GONE;
  if (course.archivedAt) {
    return { status: "error", message: "It's already archived." };
  }
  const others = await db.course.count({
    where: {
      categoryId: course.categoryId,
      id: { not: id },
      archivedAt: null,
      visibility: "live",
    },
  });

  // Only the offered places, never an address typed into the form.
  const allowed = courseArchiveRedirectOptions({
    slug: course.category.slug,
    name: localizedName(course.category.nameI18n, "en"),
    hasOtherCourses: others > 0,
  }).map((option) => option.path);
  if (!allowed.includes(target) || !isCourseRedirectTarget(target)) {
    return {
      status: "error",
      message: "Choose where its page should send visitors.",
    };
  }

  const fromPath = courseAddress(course.category.slug, course.slug);
  await db.$transaction([
    db.course.update({
      where: { id },
      data: { archivedAt: new Date(), visibility: "hidden" },
    }),
    db.slugRedirect.upsert({
      where: { fromPath },
      update: { toPath: target },
      create: { fromPath, toPath: target },
    }),
  ]);

  refresh(id);
  await logCourse(
    id,
    "course.archive",
    (name) =>
      `Archived the course ${name}; its page now sends visitors to ${target}.`,
    { redirectTo: target },
  );
  return {
    status: "saved",
    message: `Archived. Its page now sends visitors to ${target}.`,
  };
}

export async function restoreCourse(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id");
  const course = await db.course.findUnique({
    where: { id },
    select: {
      slug: true,
      archivedAt: true,
      category: { select: { slug: true } },
    },
  });
  if (!course) return GONE;
  if (!course.archivedAt) {
    return { status: "error", message: "It isn't archived." };
  }

  await db.$transaction([
    // Back as Hidden: someone checks it before it goes live again.
    db.course.update({ where: { id }, data: { archivedAt: null } }),
    db.slugRedirect.deleteMany({
      where: { fromPath: courseAddress(course.category.slug, course.slug) },
    }),
  ]);

  refresh(id);
  await logCourse(
    id,
    "course.restore",
    (name) => `Restored the course ${name} as hidden.`,
  );
  return { status: "saved", message: "Restored as Hidden." };
}

export async function moveCourse(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id");
  const direction = text(formData, "direction");
  if (direction !== "up" && direction !== "down") return GONE;

  const course = await db.course.findUnique({
    where: { id },
    select: { categoryId: true },
  });
  if (!course) return GONE;

  const rows = await db.course.findMany({
    where: { categoryId: course.categoryId, archivedAt: null },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const order = moveInOrder(
    rows.map((row) => row.id),
    id,
    direction,
  );
  // Every position is rewritten, so gaps and ties from older edits go away.
  await db.$transaction(
    order.map((courseId, index) =>
      db.course.update({
        where: { id: courseId },
        data: { sortOrder: index },
      }),
    ),
  );

  refresh();
  await logCourse(
    id,
    "course.move",
    (name) => `Moved the course ${name} ${direction}.`,
  );
  return { status: "saved", message: "Moved." };
}

// ------------------------------------------------------------------- Fields

export async function createCategory(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const parsed = parseCategory(formObject(formData));
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }
  const slug = slugFor(parsed.values.slug, parsed.values.name);
  if (!slug) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: { slug: "Give the field a web address in English letters." },
    };
  }

  const clash = await db.courseCategory.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (clash) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: {
        slug: `A field already uses the web address “${slug}”. Choose a different one.`,
      },
    };
  }

  const last = await db.courseCategory.aggregate({ _max: { sortOrder: true } });
  const createdCategory = await db.courseCategory.create({
    select: { id: true },
    data: {
      slug,
      nameI18n: { en: parsed.values.name },
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
  });

  refresh();
  await logCategory(
    createdCategory.id,
    "course_category.create",
    `Added the field ${parsed.values.name}.`,
  );
  return {
    status: "saved",
    message: "Field added. It shows once a course in it has a page.",
  };
}

export async function renameCategory(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id");
  const parsed = parseCategory({ name: text(formData, "name") });
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }

  const category = await db.courseCategory.findUnique({
    where: { id },
    select: { nameI18n: true },
  });
  if (!category) return GONE;

  // Only the English name changes; names in other languages are kept.
  const names =
    category.nameI18n && typeof category.nameI18n === "object"
      ? (category.nameI18n as Record<string, unknown>)
      : {};
  await db.courseCategory.update({
    where: { id },
    data: { nameI18n: { ...names, en: parsed.values.name } },
  });

  refresh();
  const oldName = typeof names.en === "string" ? names.en : "";
  if (oldName !== parsed.values.name) {
    await audit({
      action: "course_category.rename",
      entityType: "course_category",
      entityId: id,
      entityLabel: parsed.values.name,
      summary: `Renamed the field ${oldName} to ${parsed.values.name}.`,
      changes: { name: { from: oldName || null, to: parsed.values.name } },
    });
  }
  return { status: "saved", message: "Renamed." };
}

export async function setCategoryVisibility(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const visibility = text(formData, "visibility");
  if (visibility !== "live" && visibility !== "hidden") {
    return { status: "error", message: "Choose Live or Hidden." };
  }
  const { count } = await db.courseCategory.updateMany({
    where: { id: text(formData, "id") },
    data: { visibility },
  });
  if (count === 0) return GONE;

  refresh();
  await logCategory(
    text(formData, "id"),
    visibility === "live" ? "course_category.publish" : "course_category.hide",
    visibility === "live"
      ? "Showed a field of study on the website."
      : "Hid a field of study, with all its courses' pages.",
  );
  return {
    status: "saved",
    message:
      visibility === "live"
        ? "Shown on the website."
        : "Hidden, with all its courses' pages.",
  };
}

export async function moveCategory(
  _previous: CatalogueState,
  formData: FormData,
): Promise<CatalogueState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = text(formData, "id");
  const direction = text(formData, "direction");
  if (direction !== "up" && direction !== "down") return GONE;

  const rows = await db.courseCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const ids = rows.map((row) => row.id);
  if (!ids.includes(id)) return GONE;

  await db.$transaction(
    moveInOrder(ids, id, direction).map((categoryId, index) =>
      db.courseCategory.update({
        where: { id: categoryId },
        data: { sortOrder: index },
      }),
    ),
  );

  refresh();
  await logCategory(
    id,
    "course_category.move",
    `Moved a field of study ${direction}.`,
  );
  return { status: "saved", message: "Moved." };
}
