import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Applications against a real database (DASH-02): kept on the lead, seen by
 * the lead's student only, and never cutting a university loose.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { listApplicationsForLeads, listStudentApplications } =
  await import("@/lib/applications/applications");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919004";
let serial = 0;

afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
});

async function studentWithLead() {
  serial += 1;
  const phone = `${PHONE_PREFIX}${String(Date.now()).slice(-5)}${serial % 10}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Application Test", phone },
    select: { id: true },
  });
  const lead = await db.lead.create({
    data: {
      name: "Application Test",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
    },
    select: { id: true, code: true },
  });
  return { userId: user.id, leadId: lead.id, leadCode: lead.code };
}

async function anyUniversity() {
  return db.university.findFirstOrThrow({ select: { id: true, name: true } });
}

describe("applications", () => {
  it("are listed on their lead and for their own student only", async () => {
    const mine = await studentWithLead();
    const other = await studentWithLead();
    const university = await anyUniversity();
    await db.application.create({
      data: {
        leadId: mine.leadId,
        universityId: university.id,
        courseText: "B.Tech CSE",
        status: "applied",
      },
    });

    const byLead = await listApplicationsForLeads([
      mine.leadCode,
      other.leadCode,
    ]);
    expect(byLead.get(mine.leadCode)).toHaveLength(1);
    expect(byLead.get(mine.leadCode)?.[0]).toMatchObject({
      universityName: university.name,
      courseText: "B.Tech CSE",
      status: "applied",
    });
    expect(byLead.has(other.leadCode)).toBe(false);

    expect(await listStudentApplications(mine.userId)).toHaveLength(1);
    expect(await listStudentApplications(other.userId)).toHaveLength(0);
  });

  it("go with the lead when it is deleted", async () => {
    const who = await studentWithLead();
    const university = await anyUniversity();
    const application = await db.application.create({
      data: { leadId: who.leadId, universityId: university.id },
      select: { id: true },
    });
    await db.lead.delete({ where: { id: who.leadId } });
    expect(await db.application.count({ where: { id: application.id } })).toBe(
      0,
    );
  });

  it("keep a university from being deleted while they point at it", async () => {
    const who = await studentWithLead();
    const university = await anyUniversity();
    await db.application.create({
      data: { leadId: who.leadId, universityId: university.id },
    });
    await expect(
      db.university.delete({ where: { id: university.id } }),
    ).rejects.toThrow();
  });
});
