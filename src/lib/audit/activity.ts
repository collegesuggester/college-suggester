import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/lib/auth/permissions";
import { db } from "@/lib/db";

import {
  ACTIVITY_PAGE_SIZE,
  type ActivityFilters,
  activityWindow,
} from "./activity-filters";

/** Reading the activity log for the admin's Activity page (A22). */

export type ActivityItem = {
  id: string;
  at: Date;
  actorId: string | null;
  actorName: string;
  actorRole: Role | null;
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null;
  summary: string;
  changes: unknown;
  ip: string | null;
};

export async function listActivity(filters: ActivityFilters): Promise<{
  items: ActivityItem[];
  total: number;
  page: number;
  pageCount: number;
}> {
  const window = activityWindow(filters);
  // One record's history: its own entries and those of its parts (a
  // university's course rows and cutoffs).
  const record: Prisma.AuditLogWhereInput = filters.entityId
    ? {
        OR: [
          { entityType: filters.area ?? undefined, entityId: filters.entityId },
          { parentId: filters.entityId },
        ],
      }
    : filters.area
      ? { entityType: filters.area }
      : {};
  const where: Prisma.AuditLogWhereInput = {
    AND: [record],
    ...(filters.actor ? { actorId: filters.actor } : {}),
    ...(window.gte || window.lt ? { at: window } : {}),
    ...(filters.q
      ? {
          OR: [
            { summary: { contains: filters.q, mode: "insensitive" } },
            { entityLabel: { contains: filters.q, mode: "insensitive" } },
            { actorName: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const total = await db.auditLog.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const items = await db.auditLog.findMany({
    where,
    // uuid v7 ids grow with time, so they settle ties within one instant.
    orderBy: [{ at: "desc" }, { id: "desc" }],
    skip: (page - 1) * ACTIVITY_PAGE_SIZE,
    take: ACTIVITY_PAGE_SIZE,
  });
  return { items, total, page, pageCount };
}

/** Everyone who appears in the log, for the "Person" filter. */
export async function listActivityActors(): Promise<
  { id: string; name: string }[]
> {
  const rows = await db.auditLog.groupBy({
    by: ["actorId", "actorName"],
    where: { actorId: { not: null } },
    orderBy: { actorName: "asc" },
  });
  // An account renamed at some point appears once.
  const byId = new Map<string, string>();
  for (const row of rows) byId.set(row.actorId!, row.actorName);
  return [...byId].map(([id, name]) => ({ id, name }));
}
