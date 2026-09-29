"use server";

import { revalidatePath } from "next/cache";

import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { type Direction, moveId } from "./content-order";
import {
  parseFaq,
  parseTestimonial,
  testimonialShowBlocker,
} from "./faq-testimonial-schema";

/**
 * The homepage questions and the testimonials (A15). Content editors and
 * admins ("content.write"). Small parts of one page, so a removed one is
 * deleted after a confirmation in the screen. A testimonial is shown only with
 * the student's consent on file (TRUST-04).
 */

export type ContentItemState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

const NOT_ALLOWED: ContentItemState = {
  status: "error",
  message: "You can't edit the website's content.",
};
const GONE: ContentItemState = {
  status: "error",
  message: "That item no longer exists. Reload the page.",
};
const FIX = "Please fix the highlighted fields.";

function fields(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

/**
 * One activity entry. A homepage FAQ is named by its question; a testimonial
 * only by its id, because it carries a student's name.
 */
async function logFaq(id: string, action: AuditAction, verb: string) {
  const text = await db.faqTranslation.findUnique({
    where: { faqId_locale: { faqId: id, locale: "en" } },
    select: { question: true },
  });
  const question = text?.question.slice(0, 80) ?? "a question";
  await audit({
    action,
    entityType: "homepage_faq",
    entityId: id,
    entityLabel: question,
    summary: `${verb} the homepage FAQ "${question}".`,
  });
}

async function logTestimonial(id: string, action: AuditAction, verb: string) {
  await audit({
    action,
    entityType: "testimonial",
    entityId: id,
    summary: `${verb} a testimonial.`,
  });
}

function refresh(area: "faqs" | "testimonials") {
  revalidatePath(`/admin/content/${area}`);
  revalidatePath("/", "layout");
}

// ----------------------------------------------------------------- FAQs

export async function saveFaq(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "") || null;
  const parsed = parseFaq(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  const { question, answer } = parsed.values;

  if (id) {
    const existing = await db.faq.findFirst({
      where: { id, isHomepage: true },
      select: { id: true },
    });
    if (!existing) return GONE;
  }

  const savedId = await db.$transaction(async (tx) => {
    const faq = id
      ? { id }
      : await tx.faq.create({
          data: {
            isHomepage: true,
            visibility: "live",
            // New questions go to the end.
            sortOrder:
              ((
                await tx.faq.aggregate({
                  where: { isHomepage: true },
                  _max: { sortOrder: true },
                })
              )._max.sortOrder ?? -1) + 1,
          },
          select: { id: true },
        });
    await tx.faqTranslation.upsert({
      where: { faqId_locale: { faqId: faq.id, locale: "en" } },
      update: { question, answer },
      create: { faqId: faq.id, locale: "en", question, answer },
    });
    return faq.id;
  });

  refresh("faqs");
  await logFaq(
    savedId,
    id ? "homepage_faq.update" : "homepage_faq.create",
    id ? "Edited" : "Added",
  );
  return { status: "saved", message: id ? "Saved." : "Question added." };
}

export async function setFaqVisible(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const live = formData.get("visible") === "true";
  const { count } = await db.faq.updateMany({
    where: { id, isHomepage: true },
    data: { visibility: live ? "live" : "hidden" },
  });
  if (count === 0) return GONE;
  refresh("faqs");
  await logFaq(
    id,
    live ? "homepage_faq.publish" : "homepage_faq.hide",
    live ? "Showed" : "Hid",
  );
  return { status: "saved", message: "Saved." };
}

export async function moveFaq(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const rows = await db.faq.findMany({
    where: { isHomepage: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, sortOrder: true },
  });
  const id = String(formData.get("id") ?? "");
  if (!rows.some((row) => row.id === id)) return GONE;

  const next = moveId(
    rows.map((row) => row.id),
    id,
    (formData.get("direction") === "up" ? "up" : "down") as Direction,
  );
  await db.$transaction(
    next.map((faqId, index) =>
      db.faq.update({ where: { id: faqId }, data: { sortOrder: index } }),
    ),
  );
  refresh("faqs");
  await logFaq(
    id,
    "homepage_faq.move",
    formData.get("direction") === "up" ? "Moved up" : "Moved down",
  );
  return { status: "saved", message: "Moved." };
}

export async function deleteFaq(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const text = await db.faqTranslation.findUnique({
    where: { faqId_locale: { faqId: id, locale: "en" } },
    select: { question: true },
  });
  const { count } = await db.faq.deleteMany({
    where: { id, isHomepage: true },
  });
  if (count === 0) return GONE;
  refresh("faqs");
  const question = text?.question.slice(0, 80) ?? "a question";
  await audit({
    action: "homepage_faq.delete",
    entityType: "homepage_faq",
    entityId: id,
    entityLabel: question,
    summary: `Deleted the homepage FAQ "${question}".`,
  });
  return { status: "saved", message: "Deleted." };
}

// --------------------------------------------------------- testimonials

export async function saveTestimonial(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "") || null;
  const parsed = parseTestimonial(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };
  const values = parsed.values;

  let visibility: "live" | "hidden" | undefined;
  if (id) {
    const existing = await db.testimonial.findUnique({
      where: { id },
      select: { visibility: true },
    });
    if (!existing) return GONE;
    // Taking away the consent takes the testimonial off the site.
    if (existing.visibility === "live" && !values.consentOnFile) {
      visibility = "hidden";
    }
  }

  const data = {
    studentName: values.studentName,
    course: values.course,
    rating: values.rating,
    consentOnFile: values.consentOnFile,
  };

  const savedId = await db.$transaction(async (tx) => {
    const row = id
      ? await tx.testimonial.update({
          where: { id },
          data: { ...data, ...(visibility ? { visibility } : {}) },
          select: { id: true },
        })
      : await tx.testimonial.create({
          data: {
            ...data,
            visibility: "hidden",
            sortOrder:
              ((await tx.testimonial.aggregate({ _max: { sortOrder: true } }))
                ._max.sortOrder ?? -1) + 1,
          },
          select: { id: true },
        });
    await tx.testimonialTranslation.upsert({
      where: { testimonialId_locale: { testimonialId: row.id, locale: "en" } },
      update: { quote: values.quote },
      create: { testimonialId: row.id, locale: "en", quote: values.quote },
    });
    return row.id;
  });

  refresh("testimonials");
  await logTestimonial(
    savedId,
    id ? "testimonial.update" : "testimonial.create",
    id
      ? visibility === "hidden"
        ? "Edited and hid (no consent on file)"
        : "Edited"
      : "Added",
  );
  return {
    status: "saved",
    message: id
      ? visibility === "hidden"
        ? "Saved. It was taken off the website because consent isn't on file."
        : "Saved."
      : "Testimonial added. It is hidden until you show it.",
  };
}

export async function setTestimonialVisible(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const live = formData.get("visible") === "true";
  const row = await db.testimonial.findUnique({
    where: { id },
    select: { consentOnFile: true },
  });
  if (!row) return GONE;

  if (live) {
    const blocker = testimonialShowBlocker(row.consentOnFile);
    if (blocker) return { status: "error", message: blocker };
  }
  await db.testimonial.update({
    where: { id },
    data: { visibility: live ? "live" : "hidden" },
  });
  refresh("testimonials");
  await logTestimonial(
    id,
    live ? "testimonial.publish" : "testimonial.hide",
    live ? "Showed" : "Hid",
  );
  return {
    status: "saved",
    message: live ? "Shown on the website." : "Hidden.",
  };
}

export async function moveTestimonial(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const rows = await db.testimonial.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: { id: true },
  });
  const id = String(formData.get("id") ?? "");
  if (!rows.some((row) => row.id === id)) return GONE;

  const next = moveId(
    rows.map((row) => row.id),
    id,
    (formData.get("direction") === "up" ? "up" : "down") as Direction,
  );
  await db.$transaction(
    next.map((rowId, index) =>
      db.testimonial.update({
        where: { id: rowId },
        data: { sortOrder: index },
      }),
    ),
  );
  refresh("testimonials");
  await logTestimonial(
    id,
    "testimonial.move",
    formData.get("direction") === "up" ? "Moved up" : "Moved down",
  );
  return { status: "saved", message: "Moved." };
}

export async function deleteTestimonial(
  _previous: ContentItemState,
  formData: FormData,
): Promise<ContentItemState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const { count } = await db.testimonial.deleteMany({ where: { id } });
  if (count === 0) return GONE;
  refresh("testimonials");
  await logTestimonial(id, "testimonial.delete", "Deleted");
  return { status: "saved", message: "Deleted." };
}
