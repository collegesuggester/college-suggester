import "server-only";

import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";

/**
 * One line in the activity log for a change to part of a university's page
 * (a date, a scholarship, an FAQ, a photo), filed against the university so
 * its history reads as one list.
 */
export async function logUniversityPart(
  universityId: string,
  action: AuditAction,
  what: string,
): Promise<void> {
  const university = await db.university.findUnique({
    where: { id: universityId },
    select: { name: true },
  });
  await audit({
    action,
    entityType: "university",
    entityId: universityId,
    entityLabel: university?.name ?? null,
    summary: `${what} on ${university?.name ?? "a university"}.`,
  });
}
