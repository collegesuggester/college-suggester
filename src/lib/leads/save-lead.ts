import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";

/**
 * Saving one lead that an admin typed in or imported (LEAD-05, 08, 08b).
 *
 * The client's rule, once, for both paths: one student is one lead, keyed by
 * mobile number. A number already in the CRM is **never** turned into a second
 * lead and **never** moved to another partner. The enquiry is added to the
 * lead's history ("Enquired again", which the partner sees) and the caller is
 * told, so the admin can report how many rows were kept where they were.
 *
 * Runs inside the caller's transaction, so an import applies all or nothing.
 */

export type LeadInput = {
  name: string;
  phone: string;
  whatsappPhone: string | null;
  email: string | null;
  classQualification: string | null;
  courseText: string | null;
  cityText: string | null;
  /** The catalogue state the city is in, when the sheet named one we know. */
  stateId?: string | null;
  entranceExam: string | null;
  percentage: number | null;
  budget: { min: number | null; max: number | null } | null;
  sourceChannel: string;
  campaign: string | null;
  remarks: string | null;
  /** When the student actually enquired (an import's "Enquiry Date"). */
  enquiryDate: Date | null;
  origin: "admin_added" | "import";
  /** Null = unassigned. */
  partnerId: string | null;
  /** The admin doing this. */
  actorId: string;
  consentTextId: string;
};

export type SavedLead =
  | { kind: "created"; id: string; code: string }
  | {
      kind: "duplicate";
      id: string;
      code: string;
      /** The partner who already has this student, if any: they keep them. */
      partnerName: string | null;
    };

/** The consent wording used when an admin confirms a student agreed. */
export async function adminConsentTextId(): Promise<string | null> {
  const text = await db.consentText.findFirst({
    where: { purpose: "admin_import", locale: "en", isCurrent: true },
    select: { id: true },
  });
  return text?.id ?? null;
}

/** The catalogue course a typed-in name stands for, or null. */
async function courseIdFor(
  tx: Prisma.TransactionClient,
  text: string | null,
): Promise<string | null> {
  if (!text) return null;
  const course = await tx.course.findFirst({
    where: {
      OR: [
        { slug: slugify(text) },
        {
          translations: {
            some: { locale: "en", name: { equals: text, mode: "insensitive" } },
          },
        },
      ],
    },
    select: { id: true },
  });
  return course?.id ?? null;
}

export async function saveLead(
  tx: Prisma.TransactionClient,
  input: LeadInput,
): Promise<SavedLead> {
  const now = new Date();
  const enquiredAt = input.enquiryDate ?? now;
  const formType = input.origin === "import" ? "import" : "admin_added";

  const existing = await tx.lead.findUnique({
    where: { phone: input.phone },
    select: {
      id: true,
      code: true,
      email: true,
      whatsappPhone: true,
      classQualification: true,
      assignedPartner: { select: { name: true } },
    },
  });

  if (existing) {
    await tx.lead.update({
      where: { id: existing.id },
      data: {
        enquiryCount: { increment: 1 },
        lastEnquiredAt: enquiredAt > now ? now : enquiredAt,
        // Fill in only what we didn't know; nothing earlier is overwritten,
        // and the partner they are with is never changed.
        email: existing.email ?? input.email,
        whatsappPhone: existing.whatsappPhone ?? input.whatsappPhone,
        classQualification:
          existing.classQualification ?? input.classQualification,
      },
    });
    await tx.leadActivity.create({
      data: {
        leadId: existing.id,
        actorUserId: input.actorId,
        type: "enquired_again",
        note:
          input.origin === "import"
            ? "Enquired again: found in an imported sheet"
            : "Enquired again: added by an admin",
      },
    });
    await tx.leadEnquiry.create({
      data: {
        leadId: existing.id,
        formType,
        payload: enquiryPayload(input),
        occurredAt: enquiredAt,
        locale: "en",
      },
    });
    return {
      kind: "duplicate",
      id: existing.id,
      code: existing.code,
      partnerName: existing.assignedPartner?.name ?? null,
    };
  }

  const courseId = await courseIdFor(tx, input.courseText);

  const lead = await tx.lead.create({
    data: {
      name: input.name,
      phone: input.phone,
      whatsappPhone: input.whatsappPhone,
      email: input.email,
      classQualification: input.classQualification,
      preferredCourseId: courseId,
      preferredCourseText: input.courseText,
      preferredStateId: input.stateId ?? null,
      preferredCityText: input.cityText,
      percentage: input.percentage,
      entranceExam: input.entranceExam,
      budgetMin: input.budget?.min ?? null,
      budgetMax: input.budget?.max ?? null,
      origin: input.origin,
      sourceChannel:
        input.sourceChannel as Prisma.LeadCreateInput["sourceChannel"],
      campaign: input.campaign,
      lastRemark: input.remarks,
      addedByUserId: input.actorId,
      ...(input.partnerId
        ? { assignedPartnerId: input.partnerId, assignedAt: now }
        : {}),
      lastEnquiredAt: enquiredAt > now ? now : enquiredAt,
      locale: "en",
      consentTextId: input.consentTextId,
      consentAt: now,
    },
    select: { id: true, code: true },
  });

  await tx.leadEnquiry.create({
    data: {
      leadId: lead.id,
      formType,
      payload: enquiryPayload(input),
      occurredAt: enquiredAt,
      locale: "en",
    },
  });

  if (input.remarks) {
    await tx.leadActivity.create({
      data: {
        leadId: lead.id,
        actorUserId: input.actorId,
        type: "remark",
        note: input.remarks,
      },
    });
  }

  if (input.partnerId) {
    await tx.leadAssignment.create({
      data: {
        leadId: lead.id,
        partnerId: input.partnerId,
        assignedById: input.actorId,
        assignedAt: now,
        reason:
          input.origin === "import"
            ? "Assigned on import"
            : "Assigned when added",
      },
    });
    await tx.leadActivity.create({
      data: {
        leadId: lead.id,
        actorUserId: input.actorId,
        type: "assigned",
        note: "Assigned when the lead was added",
      },
    });
  }

  return { kind: "created", id: lead.id, code: lead.code };
}

/** What was typed, minus the contact details (they live on the lead only). */
function enquiryPayload(input: LeadInput): Prisma.InputJsonValue {
  return {
    classQualification: input.classQualification,
    courseText: input.courseText,
    cityText: input.cityText,
    percentage: input.percentage,
    entranceExam: input.entranceExam,
    sourceChannel: input.sourceChannel,
    campaign: input.campaign,
  };
}
