import type { PrismaClient } from "@/generated/prisma/client";

import type { Role } from "@/lib/auth/permissions";

import { ACTION_SHAPE, type AuditAction, type EntityType } from "./areas";
import type { AuditChanges } from "./changes";

/**
 * Writing one audit entry (A22). Takes the database client as an argument so
 * the server scripts (npm run db:load-top) can record what they did too; the
 * app itself calls audit() in ./audit.ts, which fills in who and from where.
 */

export type AuditActor = {
  id: string | null;
  name: string;
  role: Role | null;
};

export type AuditEntry = {
  /** "area.verb", e.g. "university.update". */
  action: AuditAction;
  entityType: EntityType;
  entityId?: string | null;
  /** What the record is called now: a university's name, a lead's code. */
  entityLabel?: string | null;
  /** The record this one belongs to, e.g. a course row's university id. */
  parentId?: string | null;
  summary: string;
  /** Field changes from changedFields(), or other facts worth keeping. */
  changes?: AuditChanges | Record<string, unknown> | null;
};

export async function recordAudit(
  client: Pick<PrismaClient, "auditLog">,
  actor: AuditActor,
  entry: AuditEntry,
  ip: string | null = null,
): Promise<void> {
  if (!ACTION_SHAPE.test(entry.action)) {
    throw new Error(`Audit action "${entry.action}" must look like area.verb.`);
  }
  const changes =
    entry.changes && Object.keys(entry.changes).length > 0
      ? (JSON.parse(JSON.stringify(entry.changes)) as object)
      : undefined;
  await client.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      entityLabel: entry.entityLabel ?? null,
      parentId: entry.parentId ?? null,
      summary: entry.summary,
      changes,
      ip,
    },
  });
}
