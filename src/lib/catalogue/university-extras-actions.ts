"use server";

import { revalidatePath } from "next/cache";

import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { logUniversityPart as logPart } from "./log-university-part";

import {
  moveInOrder,
  parseFaq,
  parseImportantDate,
  parseScholarship,
} from "./university-extras-schema";

/**
 * Important dates, scholarships and FAQs on a university page (ADM-02).
 *
 * These are small parts of one page, with no address of their own, so a
 * removed one is deleted (after a confirmation in the page) rather than
 * archived. An FAQ can also be hidden without being deleted. Every action
 * checks the item belongs to the university named in the form, so a
 * tampered form can't touch another university's page.
 */

export type ExtraState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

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

function refresh(universityId: string, part: string) {
  revalidatePath(`/admin/universities/${universityId}/${part}`);
  revalidatePath(`/admin/universities/${universityId}`, "layout");
}

async function universityExists(id: string) {
  const row = await db.university.findUnique({
    where: { id },
    select: { id: true },
  });
  return row !== null;
}

// ------------------------------------------------------------------ Dates

export async function saveImportantDate(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const id = text(formData, "id") || null;
  if (!(await universityExists(universityId))) return GONE;

  const parsed = parseImportantDate(formObject(formData));
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }
  const values = parsed.values;

  // "Applies to" must be one of this university's own courses.
  if (values.universityCourseId) {
    const course = await db.universityCourse.findFirst({
      where: { id: values.universityCourseId, universityId },
      select: { id: true },
    });
    if (!course) {
      return {
        status: "error",
        message: FIX_FIELDS,
        errors: { universityCourseId: "Choose a course from the list." },
      };
    }
  }

  const data = {
    event: values.event,
    date: new Date(`${values.date}T00:00:00Z`),
    isTentative: values.isTentative,
    universityCourseId: values.universityCourseId,
    sourceUrl: values.sourceUrl,
  };

  if (id) {
    const existing = await db.importantDate.findFirst({
      where: { id, universityId },
      select: { id: true },
    });
    if (!existing) return GONE;
  }

  await db.$transaction(async (tx) => {
    const row = id
      ? await tx.importantDate.update({
          where: { id },
          data,
          select: { id: true },
        })
      : await tx.importantDate.create({
          data: { ...data, universityId },
          select: { id: true },
        });
    await tx.importantDateTranslation.upsert({
      where: {
        importantDateId_locale: { importantDateId: row.id, locale: "en" },
      },
      update: { notes: values.notes ?? "" },
      create: {
        importantDateId: row.id,
        locale: "en",
        notes: values.notes ?? "",
      },
    });
  });

  refresh(universityId, "dates");
  await logPart(
    universityId,
    id ? "university_date.update" : "university_date.create",
    id ? "Edited an important date" : "Added an important date",
  );
  return { status: "saved", message: id ? "Saved." : "Date added." };
}

export async function deleteImportantDate(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const universityId = text(formData, "universityId");
  const { count } = await db.importantDate.deleteMany({
    where: { id: text(formData, "id"), universityId },
  });
  if (count === 0) return GONE;
  refresh(universityId, "dates");
  await logPart(
    universityId,
    "university_date.delete",
    "Deleted an important date",
  );
  return { status: "saved", message: "Date deleted." };
}

// ------------------------------------------------------------ Scholarships

async function nextSortOrder(
  table: "scholarship" | "faq",
  universityId: string,
) {
  const last =
    table === "scholarship"
      ? await db.scholarship.aggregate({
          where: { universityId },
          _max: { sortOrder: true },
        })
      : await db.faq.aggregate({
          where: { universityId },
          _max: { sortOrder: true },
        });
  return (last._max.sortOrder ?? -1) + 1;
}

export async function saveScholarship(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const id = text(formData, "id") || null;
  if (!(await universityExists(universityId))) return GONE;

  const parsed = parseScholarship(formObject(formData));
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }
  const { sourceUrl, ...english } = parsed.values;

  if (id) {
    const existing = await db.scholarship.findFirst({
      where: { id, universityId },
      select: { id: true },
    });
    if (!existing) return GONE;
  }
  const sortOrder = id
    ? undefined
    : await nextSortOrder("scholarship", universityId);

  await db.$transaction(async (tx) => {
    const row = id
      ? await tx.scholarship.update({
          where: { id },
          data: { sourceUrl },
          select: { id: true },
        })
      : await tx.scholarship.create({
          data: { universityId, sourceUrl, sortOrder },
          select: { id: true },
        });
    await tx.scholarshipTranslation.upsert({
      where: { scholarshipId_locale: { scholarshipId: row.id, locale: "en" } },
      update: english,
      create: { scholarshipId: row.id, locale: "en", ...english },
    });
  });

  refresh(universityId, "scholarships");
  await logPart(
    universityId,
    id ? "scholarship.update" : "scholarship.create",
    id ? "Edited a scholarship" : "Added a scholarship",
  );
  return { status: "saved", message: id ? "Saved." : "Scholarship added." };
}

export async function deleteScholarship(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const universityId = text(formData, "universityId");
  const { count } = await db.scholarship.deleteMany({
    where: { id: text(formData, "id"), universityId },
  });
  if (count === 0) return GONE;
  refresh(universityId, "scholarships");
  await logPart(universityId, "scholarship.delete", "Deleted a scholarship");
  return { status: "saved", message: "Scholarship deleted." };
}

// -------------------------------------------------------------------- FAQs

export async function saveFaq(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const id = text(formData, "id") || null;
  if (!(await universityExists(universityId))) return GONE;

  const parsed = parseFaq(formObject(formData));
  if (!parsed.ok) {
    return { status: "error", message: FIX_FIELDS, errors: parsed.errors };
  }

  if (id) {
    const existing = await db.faq.findFirst({
      where: { id, universityId },
      select: { id: true },
    });
    if (!existing) return GONE;
  }
  const sortOrder = id ? undefined : await nextSortOrder("faq", universityId);

  await db.$transaction(async (tx) => {
    const row = id
      ? { id }
      : await tx.faq.create({
          data: { universityId, sortOrder },
          select: { id: true },
        });
    await tx.faqTranslation.upsert({
      where: { faqId_locale: { faqId: row.id, locale: "en" } },
      update: parsed.values,
      create: { faqId: row.id, locale: "en", ...parsed.values },
    });
  });

  refresh(universityId, "faqs");
  await logPart(
    universityId,
    id ? "university_faq.update" : "university_faq.create",
    id ? "Edited an FAQ" : "Added an FAQ",
  );
  return { status: "saved", message: id ? "Saved." : "Question added." };
}

export async function deleteFaq(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const universityId = text(formData, "universityId");
  const { count } = await db.faq.deleteMany({
    where: { id: text(formData, "id"), universityId },
  });
  if (count === 0) return GONE;
  refresh(universityId, "faqs");
  await logPart(universityId, "university_faq.delete", "Deleted an FAQ");
  return { status: "saved", message: "Question deleted." };
}

export async function setFaqVisibility(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const universityId = text(formData, "universityId");
  const visibility = text(formData, "visibility");
  if (visibility !== "live" && visibility !== "hidden") return GONE;

  const { count } = await db.faq.updateMany({
    where: { id: text(formData, "id"), universityId },
    data: { visibility },
  });
  if (count === 0) return GONE;
  refresh(universityId, "faqs");
  await logPart(
    universityId,
    visibility === "live" ? "university_faq.publish" : "university_faq.hide",
    visibility === "live" ? "Showed an FAQ" : "Hid an FAQ",
  );
  return {
    status: "saved",
    message: visibility === "live" ? "Shown on the website." : "Hidden.",
  };
}

// ---------------------------------------------------------------- Ordering

/** Moves a scholarship or an FAQ one place up or down. */
export async function moveUniversityItem(
  _previous: ExtraState,
  formData: FormData,
): Promise<ExtraState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const id = text(formData, "id");
  const kind = text(formData, "kind");
  const direction = text(formData, "direction");
  if (direction !== "up" && direction !== "down") return GONE;
  if (kind !== "faq" && kind !== "scholarship") return GONE;

  const query = {
    where: { universityId },
    orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
    select: { id: true },
  };
  const rows =
    kind === "faq"
      ? await db.faq.findMany(query)
      : await db.scholarship.findMany(query);
  const ids = rows.map((row) => row.id);
  if (!ids.includes(id)) return GONE;

  // Rewrite every position, so gaps and ties from older edits go away.
  const order = moveInOrder(ids, id, direction);
  await db.$transaction(
    order.map((rowId, index) =>
      kind === "faq"
        ? db.faq.update({ where: { id: rowId }, data: { sortOrder: index } })
        : db.scholarship.update({
            where: { id: rowId },
            data: { sortOrder: index },
          }),
    ),
  );

  refresh(universityId, kind === "faq" ? "faqs" : "scholarships");
  await logPart(
    universityId,
    kind === "faq" ? "university_faq.move" : "scholarship.move",
    `Moved ${kind === "faq" ? "an FAQ" : "a scholarship"} ${direction}`,
  );
  return { status: "saved", message: "Moved." };
}
