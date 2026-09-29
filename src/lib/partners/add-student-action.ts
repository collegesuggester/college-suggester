"use server";

import { revalidatePath } from "next/cache";
import { z } from "@/lib/zod";

import { getSignedInUser } from "@/lib/auth/session";
import { normaliseIndianMobile } from "@/lib/contact";
import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";
import { sendDuplicateStudentAlert } from "@/lib/notifications/lead-alert";

/**
 * A partner adding a student they found themselves (PRT-15).
 *
 * The client's rules, confirmed 2026-09-11:
 * - the student belongs to College Suggester, and the partner keeps the credit
 *   (they are recorded as the one who added them, and the lead is theirs);
 * - a number that is already in the CRM is blocked with a neutral message and
 *   an alert to the admin. The partner is told nothing about who has that
 *   student — that would let the sheet be used to poach.
 */

export type AddStudentState =
  | { status: "idle" }
  | { status: "added"; code: string }
  | { status: "error"; message: string };

const studentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .transform((value) => normaliseIndianMobile(value))
    .refine((value): value is string => value !== null),
  courseText: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || null),
  cityText: z
    .string()
    .trim()
    .max(80)
    .transform((value) => value || null),
  consent: z.literal("on"),
});

export async function addOwnStudent(
  _previous: AddStudentState,
  formData: FormData,
): Promise<AddStudentState> {
  const partner = await getSignedInUser();
  if (!partner || partner.role !== "partner") {
    return { status: "error", message: "Please sign in again." };
  }

  const parsed = studentSchema.safeParse({
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
    courseText: formData.get("courseText") ?? "",
    cityText: formData.get("cityText") ?? "",
    consent: formData.get("consent") ?? "",
  });

  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const messages: Record<string, string> = {
      name: "Enter the student's name.",
      phone: "Enter a 10-digit Indian mobile number.",
      consent: "Confirm that the student agreed to be contacted.",
    };
    return {
      status: "error",
      message:
        (typeof field === "string" && messages[field]) ||
        "Please check the details.",
    };
  }

  const values = parsed.data;

  const existing = await db.lead.findUnique({
    where: { phone: values.phone },
    select: { id: true, code: true },
  });

  if (existing) {
    await db.leadActivity.create({
      data: {
        leadId: existing.id,
        actorUserId: partner.id,
        type: "duplicate_blocked",
        note: `${partner.name} tried to add this number as their own student.`,
      },
    });
    await sendDuplicateStudentAlert({
      leadCode: existing.code,
      partnerName: partner.name,
    });
    await audit({
      action: "lead.duplicate_blocked",
      entityType: "lead",
      entityId: existing.id,
      entityLabel: existing.code,
      summary: `Partner ${partner.name} tried to add a number already in the CRM as ${existing.code}; blocked.`,
    });

    // Neutral on purpose: no hint of who has them, or since when.
    return {
      status: "error",
      message:
        "This student is already with College Suggester, so they can't be added again. The office has been told.",
    };
  }

  const consent =
    (await db.consentText.findFirst({
      where: {
        purpose: "partner_added_student",
        locale: "en",
        isCurrent: true,
      },
      select: { id: true },
    })) ?? null;
  if (!consent) {
    console.error("No partner-added-student consent text. Run the seed.");
    return {
      status: "error",
      message: "Something went wrong at our end. Please try again later.",
    };
  }

  const now = new Date();

  const lead = await db.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        name: values.name,
        phone: values.phone,
        whatsappPhone: values.phone,
        preferredCourseText: values.courseText,
        preferredCityText: values.cityText,
        origin: "partner_added",
        sourceChannel: "partner",
        addedByUserId: partner.id,
        assignedPartnerId: partner.id,
        assignedAt: now,
        partnerSeenAt: now,
        locale: "en",
        consentTextId: consent.id,
        consentAt: now,
      },
      select: { id: true, code: true },
    });

    await tx.leadAssignment.create({
      data: {
        leadId: created.id,
        partnerId: partner.id,
        assignedById: partner.id,
        assignedAt: now,
        reason: "Added by the partner",
      },
    });

    await tx.leadEnquiry.create({
      data: {
        leadId: created.id,
        formType: "partner_added",
        payload: { courseText: values.courseText, cityText: values.cityText },
        locale: "en",
        occurredAt: now,
      },
    });

    return created;
  });

  revalidatePath("/partner");
  await audit({
    action: "lead.create",
    entityType: "lead",
    entityId: lead.id,
    entityLabel: lead.code,
    summary: `Partner ${partner.name} added their own student as lead ${lead.code}.`,
    changes: { source: "partner" },
  });
  return { status: "added", code: lead.code };
}
