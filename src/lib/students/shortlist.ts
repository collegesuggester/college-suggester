import "server-only";

import { getUniversityCardsByIds } from "@/lib/catalogue/universities";
import type { UniversityCard } from "@/lib/catalogue/universities";
import { db } from "@/lib/db";

/**
 * "My colleges" (DASH-02): the universities a student has saved. Callers
 * pass the signed-in student's own id; the lead views show names only.
 */

/** The student's saved universities as cards, newest first. */
export async function listShortlist(
  studentUserId: string,
  locale: string,
): Promise<UniversityCard[]> {
  const saved = await db.shortlist.findMany({
    where: { studentUserId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { universityId: true },
  });
  return getUniversityCardsByIds(
    saved.map((row) => row.universityId),
    locale,
  );
}

/** Whether this student has saved this (live) university. */
export async function isShortlisted(
  studentUserId: string,
  universitySlug: string,
): Promise<boolean> {
  const row = await db.shortlist.findFirst({
    where: { studentUserId, university: { slug: universitySlug } },
    select: { id: true },
  });
  return row !== null;
}

/**
 * The names a lead's student has saved, newest first, for the admin's lead
 * page and the partner's sheet: where counselling can start.
 */
export async function shortlistNamesForLeads(
  leadCodes: string[],
): Promise<Map<string, string[]>> {
  const names = new Map<string, string[]>();
  if (leadCodes.length === 0) return names;
  const rows = await db.shortlist.findMany({
    where: { student: { studentLead: { code: { in: leadCodes } } } },
    orderBy: { createdAt: "desc" },
    select: {
      student: { select: { studentLead: { select: { code: true } } } },
      university: { select: { name: true, visibility: true } },
    },
  });
  for (const row of rows) {
    const code = row.student.studentLead?.code;
    if (!code || row.university.visibility !== "live") continue;
    names.set(code, [...(names.get(code) ?? []), row.university.name]);
  }
  return names;
}
