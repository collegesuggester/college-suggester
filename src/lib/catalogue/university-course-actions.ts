"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { Prisma } from "@/generated/prisma/client";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import {
  courseLiveBlockers,
  parseUniversityCourse,
  type UniversityCourseErrors,
  type UniversityCourseValues,
} from "./university-course-schema";

/**
 * Courses and fees at one university (ADM-02).
 *
 * Same rules as the university itself: a new course starts Hidden, it only
 * goes live with the date its fees were checked and where they came from,
 * and "delete" is Archive — the row and its history stay.
 */

export type CourseFormState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: UniversityCourseErrors };

export type CourseStatusState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string; blockers?: string[] };

const FIX_FIELDS = "Please fix the highlighted fields.";

function coursesPath(universityId: string) {
  return `/admin/universities/${universityId}/courses`;
}

function refresh(universityId: string, id?: string) {
  revalidatePath(coursesPath(universityId));
  if (id) revalidatePath(`${coursesPath(universityId)}/${id}`);
  revalidatePath("/admin/universities");
}

/** Repeated fields (the exam checkboxes) must survive the trip. */
function formObject(formData: FormData): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(formData.keys())) {
    const all = formData
      .getAll(key)
      .filter((value): value is string => typeof value === "string");
    values[key] = key === "exams" ? all : (all[0] ?? "");
  }
  return values;
}

function rowData(values: UniversityCourseValues, courseId: string) {
  return {
    courseId,
    specialisation: values.specialisation,
    durationYears: values.durationYears,
    mode: values.mode,
    totalFee: values.totalFee,
    feePerYear: values.feePerYear,
    applicationFee: values.applicationFee,
    minPercentGeneral: values.minPercentGeneral,
    minPercentReserved: values.minPercentReserved,
    requiredSubjects: values.requiredSubjects,
    directAdmission: values.directAdmission,
    seats: values.seats,
    admissionStatus: values.admissionStatus,
    applicationLastDate: values.applicationLastDate
      ? new Date(`${values.applicationLastDate}T00:00:00Z`)
      : null,
    placementPercent: values.placementPercent,
    averagePackageLpa: values.averagePackageLpa,
    isPopular: values.isPopular,
    dataSourceUrl: values.dataSourceUrl,
    lastVerifiedOn: values.lastVerifiedOn
      ? new Date(`${values.lastVerifiedOn}T00:00:00Z`)
      : null,
  };
}

function englishText(values: UniversityCourseValues) {
  return {
    eligibilityText: values.eligibilityText,
    feeNotes: values.feeNotes,
  };
}

export async function saveUniversityCourse(
  _previous: CourseFormState,
  formData: FormData,
): Promise<CourseFormState> {
  if (!(await requireContentEditor())) {
    return { status: "error", message: "You can't edit courses." };
  }

  const universityId = String(formData.get("universityId") ?? "");
  const id = String(formData.get("id") ?? "") || null;

  const university = await db.university.findUnique({
    where: { id: universityId },
    select: { id: true },
  });
  if (!university) {
    return { status: "error", message: "That university no longer exists." };
  }

  const parsed = parseUniversityCourse(formObject(formData));
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }
  const values = parsed.values;

  const [course, exams, current] = await Promise.all([
    db.course.findUnique({
      where: { slug: values.courseSlug },
      select: { id: true },
    }),
    db.entranceExam.findMany({
      where: { slug: { in: values.exams } },
      select: { id: true },
    }),
    id
      ? db.universityCourse.findFirst({
          where: { id, universityId },
          select: { id: true, visibility: true },
        })
      : Promise.resolve(null),
  ]);
  if (!course) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: { courseSlug: "Choose the course." },
    };
  }
  if (exams.length !== values.exams.length) {
    return {
      status: "error",
      message: FIX_FIELDS,
      errors: { exams: "Choose valid exams." },
    };
  }
  if (id && !current) {
    return { status: "error", message: "That course no longer exists." };
  }

  // A live row stays trustworthy: an edit can't remove what it needed.
  if (current?.visibility === "live") {
    const blockers = courseLiveBlockers({ ...values, archivedAt: null });
    if (blockers.length > 0) {
      return {
        status: "error",
        message: `It's live on the website, so it still needs this: ${blockers.join(" ")} Or hide it first.`,
      };
    }
  }

  let savedId: string;
  try {
    savedId = await db.$transaction(async (tx) => {
      const data = rowData(values, course.id);
      const row = current
        ? await tx.universityCourse.update({
            where: { id: current.id },
            data,
            select: { id: true },
          })
        : await tx.universityCourse.create({
            // New rows start hidden: nobody sees the fees until checked.
            data: { ...data, universityId, visibility: "hidden" },
            select: { id: true },
          });

      await tx.universityCourseTranslation.upsert({
        where: {
          universityCourseId_locale: {
            universityCourseId: row.id,
            locale: "en",
          },
        },
        update: englishText(values),
        create: {
          universityCourseId: row.id,
          locale: "en",
          ...englishText(values),
        },
      });

      await tx.universityCourseExam.deleteMany({
        where: { universityCourseId: row.id },
      });
      if (exams.length > 0) {
        await tx.universityCourseExam.createMany({
          data: exams.map((exam) => ({
            universityCourseId: row.id,
            entranceExamId: exam.id,
          })),
        });
      }
      return row.id;
    });
  } catch (error) {
    // The same course and specialisation twice at one university.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        message: FIX_FIELDS,
        errors: {
          specialisation: values.specialisation
            ? "This course with this specialisation is already listed here."
            : "This course is already listed here. Add a specialisation to list it again.",
        },
      };
    }
    throw error;
  }

  refresh(universityId, savedId);
  if (!current) {
    redirect(`${coursesPath(universityId)}/${savedId}?created=1` as Route);
  }
  return { status: "saved", message: "Saved." };
}

async function loadForStatus(formData: FormData) {
  const universityId = String(formData.get("universityId") ?? "");
  const id = String(formData.get("id") ?? "");
  const row = await db.universityCourse.findFirst({
    where: { id, universityId },
    select: {
      id: true,
      lastVerifiedOn: true,
      dataSourceUrl: true,
      archivedAt: true,
    },
  });
  return { universityId, row };
}

export async function setUniversityCourseVisibility(
  _previous: CourseStatusState,
  formData: FormData,
): Promise<CourseStatusState> {
  if (!(await requireContentEditor())) {
    return { status: "error", message: "You can't edit courses." };
  }
  const visibility = formData.get("visibility");
  if (visibility !== "live" && visibility !== "hidden") {
    return { status: "error", message: "Choose Live or Hidden." };
  }
  const { universityId, row } = await loadForStatus(formData);
  if (!row)
    return { status: "error", message: "That course no longer exists." };

  if (visibility === "live") {
    const blockers = courseLiveBlockers(row);
    if (blockers.length > 0) {
      return { status: "error", message: "It can't go live yet:", blockers };
    }
  }

  await db.universityCourse.update({
    where: { id: row.id },
    data: { visibility },
  });
  refresh(universityId, row.id);
  return {
    status: "done",
    message:
      visibility === "live"
        ? "It's live: students can see this course and its fees."
        : "It's hidden: students can no longer see it.",
  };
}

export async function archiveUniversityCourse(
  _previous: CourseStatusState,
  formData: FormData,
): Promise<CourseStatusState> {
  if (!(await requireContentEditor())) {
    return { status: "error", message: "You can't edit courses." };
  }
  const { universityId, row } = await loadForStatus(formData);
  if (!row)
    return { status: "error", message: "That course no longer exists." };
  if (row.archivedAt)
    return { status: "error", message: "It's already archived." };

  await db.universityCourse.update({
    where: { id: row.id },
    data: { archivedAt: new Date(), visibility: "hidden" },
  });
  refresh(universityId, row.id);
  return { status: "done", message: "Archived." };
}

export async function restoreUniversityCourse(
  _previous: CourseStatusState,
  formData: FormData,
): Promise<CourseStatusState> {
  if (!(await requireContentEditor())) {
    return { status: "error", message: "You can't edit courses." };
  }
  const { universityId, row } = await loadForStatus(formData);
  if (!row)
    return { status: "error", message: "That course no longer exists." };
  if (!row.archivedAt)
    return { status: "error", message: "It isn't archived." };

  // Back as Hidden: someone checks the fees before they go live again.
  await db.universityCourse.update({
    where: { id: row.id },
    data: { archivedAt: null },
  });
  refresh(universityId, row.id);
  return { status: "done", message: "Restored as Hidden." };
}
