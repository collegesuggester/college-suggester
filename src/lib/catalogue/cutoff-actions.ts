"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { parseCutoff } from "./cutoff-schema";
import type { ExtraState } from "./university-extras-actions";

/**
 * Cutoffs on a university's page. Like dates and scholarships they are small
 * parts of one page, so a removed one is deleted after a confirmation. Every
 * action checks the course belongs to the university named in the form, so a
 * tampered form can't touch another university's page.
 */

const NOT_ALLOWED: ExtraState = {
  status: "error",
  message: "You can't edit universities.",
};
const GONE: ExtraState = {
  status: "error",
  message: "That item no longer exists. Reload the page.",
};
const FIX_FIELDS = "Please fix the highlighted fields.";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formObject(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

/** "B.Tech CSE at KIIT", for the activity log. */
async function courseLabel(universityCourseId: string) {
  const row = await db.universityCourse.findUnique({
    where: { id: universityCourseId },
    select: {
      specialisation: true,
      university: { select: { name: true } },
      course: {
        select: {
          slug: true,
          translations: { where: { locale: "en" }, select: { name: true } },
        },
      },
    },
  });
  if (!row) return "a course";
  const name = row.course.translations[0]?.name ?? row.course.slug;
  return `${name}${row.specialisation ? ` (${row.specialisation})` : ""} at ${row.university.name}`;
}

function refresh(universityId: string) {
  revalidatePath(`/admin/universities/${universityId}/cutoffs`);
  revalidatePath(`/admin/universities/${universityId}`, "layout");
}

export async function saveCutoff(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const id = text(formData, "id") || null;
  const parsed = parseCutoff(formObject(formData));
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }
  const values = parsed.values;

  const [course, exam] = await Promise.all([
    db.universityCourse.findFirst({
      where: { id: values.universityCourseId, universityId },
      select: { id: true },
    }),
    db.entranceExam.findUnique({
      where: { slug: values.examSlug },
      select: { id: true },
    }),
  ]);
  if (!course) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: { universityCourseId: "Choose a course from the list." },
    };
  }
  if (!exam) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: { examSlug: "Choose the exam from the list." },
    };
  }

  const data = {
    universityCourseId: course.id,
    entranceExamId: exam.id,
    year: values.year,
    category: values.category,
    openingRank: values.openingRank,
    closingRank: values.closingRank,
    sourceUrl: values.sourceUrl,
  };

  const existing = id
    ? await db.admissionCutoff.findFirst({
        where: { id, universityCourse: { universityId } },
        select: {
          year: true,
          category: true,
          openingRank: true,
          closingRank: true,
          sourceUrl: true,
          universityCourseId: true,
          entranceExam: { select: { slug: true } },
        },
      })
    : null;
  if (id && !existing) return GONE;

  // One rank per course, exam, year and category.
  const clash = await db.admissionCutoff.findFirst({
    where: {
      universityCourseId: data.universityCourseId,
      entranceExamId: data.entranceExamId,
      year: data.year,
      category: data.category,
      ...(id ? { id: { not: id } } : {}),
    },
    select: { id: true },
  });
  if (clash) {
    return {
      status: "error",
      message:
        "This course already has a cutoff for that exam, year and category. Edit that one instead.",
    };
  }

  const saved = id
    ? await db.admissionCutoff.update({
        where: { id },
        data,
        select: { id: true },
      })
    : await db.admissionCutoff.create({ data, select: { id: true } });

  refresh(universityId);
  const label = `${values.examSlug} ${values.year} ${values.category} cutoff, ${await courseLabel(course.id)}`;
  const changes = changedFields(
    existing
      ? {
          ...existing,
          examSlug: existing.entranceExam.slug,
        }
      : null,
    {
      universityCourseId: data.universityCourseId,
      examSlug: values.examSlug,
      year: data.year,
      category: data.category,
      openingRank: data.openingRank,
      closingRank: data.closingRank,
      sourceUrl: data.sourceUrl,
    },
  );
  if (!existing || Object.keys(changes).length > 0) {
    await audit({
      action: existing ? "cutoff.update" : "cutoff.create",
      entityType: "cutoff",
      parentId: universityId,
      entityId: saved.id,
      entityLabel: label,
      summary: existing
        ? `Edited the ${label}: ${describeFields(changes)}.`
        : `Added the ${label}: closing rank ${data.closingRank}.`,
      changes,
    });
  }
  return { status: "saved", message: id ? "Saved." : "Cutoff added." };
}

export async function deleteCutoff(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const universityId = text(formData, "universityId");
  const id = text(formData, "id");
  const doomed = await db.admissionCutoff.findFirst({
    where: { id, universityCourse: { universityId } },
    select: {
      year: true,
      category: true,
      closingRank: true,
      universityCourseId: true,
      entranceExam: { select: { slug: true } },
    },
  });
  const { count } = await db.admissionCutoff.deleteMany({
    where: { id, universityCourse: { universityId } },
  });
  if (count === 0 || !doomed) return GONE;
  refresh(universityId);
  const label = `${doomed.entranceExam.slug} ${doomed.year} ${doomed.category} cutoff, ${await courseLabel(doomed.universityCourseId)}`;
  await audit({
    action: "cutoff.delete",
    entityType: "cutoff",
    parentId: universityId,
    entityId: id,
    entityLabel: label,
    summary: `Deleted the ${label} (closing rank was ${doomed.closingRank}).`,
  });
  return { status: "saved", message: "Cutoff deleted." };
}
