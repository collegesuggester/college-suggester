"use server";

import { revalidatePath } from "next/cache";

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

  if (id) {
    const existing = await db.admissionCutoff.findFirst({
      where: { id, universityCourse: { universityId } },
      select: { id: true },
    });
    if (!existing) return GONE;
  }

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

  if (id) {
    await db.admissionCutoff.update({ where: { id }, data });
  } else {
    await db.admissionCutoff.create({ data });
  }

  refresh(universityId);
  return { status: "saved", message: id ? "Saved." : "Cutoff added." };
}

export async function deleteCutoff(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const universityId = text(formData, "universityId");
  const { count } = await db.admissionCutoff.deleteMany({
    where: { id: text(formData, "id"), universityCourse: { universityId } },
  });
  if (count === 0) return GONE;
  refresh(universityId);
  return { status: "saved", message: "Cutoff deleted." };
}
