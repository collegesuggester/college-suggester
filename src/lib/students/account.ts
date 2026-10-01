import "server-only";

import { db } from "@/lib/db";

/**
 * A student whose mobile number has just been verified (DASH-01, LEAD-07).
 *
 * Finds or creates their account and links the lead with the same number —
 * the enquiry they made before signing up — marking it "Verified number" in
 * the admin panel and the partner's sheet, with a line in its history.
 *
 * Shared by every way a code can be verified (our own codes now, Firebase
 * later), so the rules live in one place.
 */

export type StudentSignIn =
  | { ok: true; userId: string; leadCode: string | null }
  | { ok: false; reason: "notStudentNumber" | "suspended" };

export async function signInVerifiedStudent(
  phone: string,
  locale: string,
): Promise<StudentSignIn> {
  return db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { phone },
      select: { id: true, role: true, status: true },
    });
    // A partner's or staff member's number never becomes a student account.
    if (existing && existing.role !== "student") {
      return { ok: false, reason: "notStudentNumber" } as const;
    }
    if (existing && existing.status !== "active") {
      return { ok: false, reason: "suspended" } as const;
    }

    const lead = await tx.lead.findUnique({
      where: { phone },
      select: {
        id: true,
        code: true,
        name: true,
        studentUserId: true,
        phoneVerified: true,
      },
    });

    const now = new Date();
    const user = existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: { phoneVerifiedAt: now, lastLoginAt: now },
          select: { id: true },
        })
      : await tx.user.create({
          data: {
            role: "student",
            phone,
            // Their enquiry's name when there is one; editable in My Profile.
            name: lead?.name ?? "Student",
            phoneVerifiedAt: now,
            lastLoginAt: now,
            preferredLocale: locale,
          },
          select: { id: true },
        });

    if (
      lead &&
      (lead.studentUserId === null || lead.studentUserId === user.id)
    ) {
      await tx.lead.update({
        where: { id: lead.id },
        data: { studentUserId: user.id, phoneVerified: true },
      });
      if (!lead.phoneVerified) {
        await tx.leadActivity.create({
          data: {
            leadId: lead.id,
            actorUserId: user.id,
            type: "verified_number",
            note: "Student proved the number by signing in with an SMS code",
          },
        });
      }
    }

    return { ok: true, userId: user.id, leadCode: lead?.code ?? null } as const;
  });
}
