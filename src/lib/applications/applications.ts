import "server-only";

import { db } from "@/lib/db";

import type { ApplicationStatus } from "./rules";

/**
 * Reading applications (DASH-02). Callers check who is asking: the panels
 * pass a lead the person may work; the student list takes the signed-in
 * student's own id.
 */

export type ApplicationRow = {
  id: string;
  universityId: string;
  universityName: string;
  universitySlug: string;
  /** Hidden universities keep their applications, without a public page. */
  universityLive: boolean;
  courseText: string | null;
  status: ApplicationStatus;
  note: string | null;
  updatedAt: Date;
};

const select = {
  id: true,
  courseText: true,
  status: true,
  note: true,
  updatedAt: true,
  university: {
    select: { id: true, name: true, slug: true, visibility: true },
  },
} as const;

type Raw = {
  id: string;
  courseText: string | null;
  status: ApplicationStatus;
  note: string | null;
  updatedAt: Date;
  university: { id: string; name: string; slug: string; visibility: string };
};

function toRow(raw: Raw): ApplicationRow {
  return {
    id: raw.id,
    universityId: raw.university.id,
    universityName: raw.university.name,
    universitySlug: raw.university.slug,
    universityLive: raw.university.visibility === "live",
    courseText: raw.courseText,
    status: raw.status,
    note: raw.note,
    updatedAt: raw.updatedAt,
  };
}

/** Each lead's applications, oldest first (the order they were made). */
export async function listApplicationsForLeads(
  leadCodes: string[],
): Promise<Map<string, ApplicationRow[]>> {
  const byLead = new Map<string, ApplicationRow[]>();
  if (leadCodes.length === 0) return byLead;
  const rows = await db.application.findMany({
    where: { lead: { code: { in: leadCodes } } },
    orderBy: { createdAt: "asc" },
    select: { ...select, lead: { select: { code: true } } },
  });
  for (const row of rows) {
    byLead.set(row.lead.code, [
      ...(byLead.get(row.lead.code) ?? []),
      toRow(row),
    ]);
  }
  return byLead;
}

/** The signed-in student's own applications, through their lead. */
export async function listStudentApplications(
  studentUserId: string,
): Promise<ApplicationRow[]> {
  const rows = await db.application.findMany({
    where: { lead: { studentUserId } },
    orderBy: { createdAt: "asc" },
    select,
  });
  return rows.map(toRow);
}

/** Universities a mentor can record an application to: the live ones. */
export async function listApplicationUniversities(): Promise<
  { id: string; name: string }[]
> {
  return db.university.findMany({
    where: { visibility: "live" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
