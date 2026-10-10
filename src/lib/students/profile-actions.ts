"use server";

import { revalidatePath } from "next/cache";

import { Prisma } from "@/generated/prisma/client";
import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { getSignedInUser } from "@/lib/auth/session";
import { todayInIndia } from "@/lib/catalogue/university-schema";
import { db } from "@/lib/db";

import {
  type AcademicsErrors,
  parseAcademics,
  readAcademics,
} from "./academics";
import { type ProfileErrors, parseStudentProfile } from "./profile-schema";

/** Saving My Profile (DASH-02). Only the signed-in student's own account. */

export type ProfileState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; errors: ProfileErrors };

export async function saveStudentProfile(
  _previous: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const user = await getSignedInUser();
  if (!user || user.role !== "student") {
    return { status: "error", errors: { name: "error_name" } };
  }

  const input: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") input[key] = value;
  }
  const parsed = parseStudentProfile(input);
  if (!parsed.ok) return { status: "error", errors: parsed.errors };

  const before = await db.user.findUnique({
    where: { id: user.id },
    select: { name: true, email: true, preferredLocale: true },
  });

  try {
    await db.user.update({
      where: { id: user.id },
      data: parsed.values,
    });
  } catch (error) {
    // Emails are unique across all accounts.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { status: "error", errors: { email: "error_email" } };
    }
    throw error;
  }

  revalidatePath("/[locale]/student", "layout");

  // The log says what changed, never the name or email themselves.
  const changes = changedFields(before, parsed.values, {
    hidden: ["name", "email"],
  });
  if (Object.keys(changes).length > 0) {
    await audit({
      action: "student.profile_update",
      entityType: "account",
      entityId: user.id,
      entityLabel: "Student",
      summary: `A student updated their profile: ${describeFields(changes)}.`,
      changes,
    });
  }
  return { status: "saved" };
}

export type AcademicsState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; errors: AcademicsErrors }
  | { status: "noEnquiry" };

/**
 * Saving the academic details in My profile (DASH-02), onto the student's
 * own enquiry, where their mentor and the admin read them. A line in the
 * lead's history says the student changed them.
 */
export async function saveAcademics(
  _previous: AcademicsState,
  formData: FormData,
): Promise<AcademicsState> {
  const user = await getSignedInUser();
  if (!user || user.role !== "student") return { status: "noEnquiry" };

  const input: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") input[key] = value;
  }
  const parsed = parseAcademics(input, Number(todayInIndia().slice(0, 4)));
  if (!parsed.ok) return { status: "error", errors: parsed.errors };

  const lead = await db.lead.findFirst({
    where: { studentUserId: user.id, archivedAt: null },
    select: {
      id: true,
      code: true,
      classQualification: true,
      class10Percentage: true,
      percentage: true,
      class12Stream: true,
      class12Board: true,
      passingYear: true,
      entranceExam: true,
      entranceRank: true,
    },
  });
  if (!lead) return { status: "noEnquiry" };

  const before = readAcademics(lead);
  const changes = changedFields(before, parsed.values);
  if (Object.keys(changes).length === 0) return { status: "saved" };

  await db.$transaction([
    db.lead.update({ where: { id: lead.id }, data: parsed.values }),
    db.leadActivity.create({
      data: {
        leadId: lead.id,
        actorUserId: user.id,
        type: "remark",
        note: `The student updated their academic details: ${describeFields(changes)}.`,
      },
    }),
  ]);
  await audit({
    action: "student.academics_update",
    entityType: "lead",
    entityId: lead.id,
    entityLabel: lead.code,
    summary: `${lead.code}: the student updated their academic details (${describeFields(changes)}).`,
    changes,
  });
  revalidatePath("/[locale]/student", "layout");
  return { status: "saved" };
}
