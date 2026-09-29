import { afterAll, describe, expect, it } from "vitest";

import { recordAudit } from "@/lib/audit/record";
import { createPrismaClient } from "@/lib/db/client";

import { testDatabaseUrl } from "./test-database";

/**
 * The activity log's own rules (A22), enforced by the database itself, so
 * no code path, admin tool or future bug can rewrite history.
 */

const db = createPrismaClient(testDatabaseUrl());

afterAll(() => db.$disconnect());

const actor = { id: null, name: "Test script", role: null };

async function addEntry(summary: string) {
  await recordAudit(db, actor, {
    action: "university.update",
    entityType: "university",
    entityId: "test-entity",
    entityLabel: "Test University",
    summary,
    changes: { totalFee: { from: 1200000, to: 1400000 } },
  });
  return db.auditLog.findFirstOrThrow({
    where: { summary },
    select: { id: true, changes: true, actorName: true, at: true },
  });
}

describe("audit_logs", () => {
  it("keeps an entry with who, what and the changes", async () => {
    const entry = await addEntry("Edited Test University: total fee.");
    expect(entry.actorName).toBe("Test script");
    expect(entry.changes).toEqual({
      totalFee: { from: 1200000, to: 1400000 },
    });
    expect(entry.at).toBeInstanceOf(Date);
  });

  it("refuses to change an entry", async () => {
    const entry = await addEntry("An entry nobody may edit.");
    await expect(
      db.auditLog.update({
        where: { id: entry.id },
        data: { summary: "Rewritten." },
      }),
    ).rejects.toThrow(/append-only/);
  });

  it("refuses to delete an entry, one or many", async () => {
    const entry = await addEntry("An entry nobody may delete.");
    await expect(
      db.auditLog.delete({ where: { id: entry.id } }),
    ).rejects.toThrow(/append-only/);
    await expect(db.auditLog.deleteMany({})).rejects.toThrow(/append-only/);
    expect(await db.auditLog.count({ where: { id: entry.id } })).toBe(1);
  });

  it("refuses a badly shaped action name or an empty summary", async () => {
    await expect(
      db.auditLog.create({
        data: {
          actorName: "Test script",
          action: "University Update",
          entityType: "university",
          summary: "Bad action.",
        },
      }),
    ).rejects.toThrow(/audit_logs_action_shape/);
    await expect(
      db.auditLog.create({
        data: {
          actorName: "Test script",
          action: "university.update",
          entityType: "university",
          summary: "   ",
        },
      }),
    ).rejects.toThrow(/audit_logs_summary_not_blank/);
  });

  it("checks the action name before writing, too", async () => {
    await expect(
      recordAudit(db, actor, {
        // @ts-expect-error: not an area the log knows
        action: "nonsense",
        entityType: "university",
        summary: "Never written.",
      }),
    ).rejects.toThrow(/area\.verb/);
  });
});
