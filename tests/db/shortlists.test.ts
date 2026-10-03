import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * My colleges against a real database (DASH-02): one row per student and
 * university, and the names the lead views show.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { shortlistNamesForLeads } = await import("@/lib/students/shortlist");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919003";

afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
});

async function studentWithLead() {
  const phone = `${PHONE_PREFIX}${String(Date.now()).slice(-6)}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Shortlist Test", phone },
    select: { id: true },
  });
  const lead = await db.lead.create({
    data: {
      name: "Shortlist Test",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
    },
    select: { code: true },
  });
  return { userId: user.id, leadCode: lead.code };
}

async function universities(count: number) {
  return db.university.findMany({
    orderBy: { name: "asc" },
    take: count,
    select: { id: true, name: true, visibility: true },
  });
}

describe("shortlists", () => {
  it("keeps one row per student and university", async () => {
    const who = await studentWithLead();
    const [uni] = await universities(1);
    await db.shortlist.create({
      data: { studentUserId: who.userId, universityId: uni!.id },
    });
    await expect(
      db.shortlist.create({
        data: { studentUserId: who.userId, universityId: uni!.id },
      }),
    ).rejects.toThrow();
  });

  it("gives each lead the live colleges its student saved, newest first", async () => {
    const who = await studentWithLead();
    const [a, b] = await universities(2);
    await db.university.updateMany({
      where: { id: { in: [a!.id, b!.id] } },
      data: { visibility: "live" },
    });
    await db.shortlist.create({
      data: {
        studentUserId: who.userId,
        universityId: a!.id,
        createdAt: new Date(Date.now() - 60_000),
      },
    });
    await db.shortlist.create({
      data: { studentUserId: who.userId, universityId: b!.id },
    });

    const names = await shortlistNamesForLeads([who.leadCode]);
    expect(names.get(who.leadCode)).toEqual([b!.name, a!.name]);

    // A college hidden since it was saved drops out of the list.
    await db.university.update({
      where: { id: b!.id },
      data: { visibility: "hidden" },
    });
    expect(
      (await shortlistNamesForLeads([who.leadCode])).get(who.leadCode),
    ).toEqual([a!.name]);
    await db.university.update({
      where: { id: b!.id },
      data: { visibility: b!.visibility },
    });
    await db.university.update({
      where: { id: a!.id },
      data: { visibility: a!.visibility },
    });
  });

  it("goes when the student's account goes", async () => {
    const who = await studentWithLead();
    const [uni] = await universities(1);
    await db.shortlist.create({
      data: { studentUserId: who.userId, universityId: uni!.id },
    });
    await db.lead.deleteMany({
      where: { phone: { startsWith: PHONE_PREFIX } },
    });
    await db.user.delete({ where: { id: who.userId } });
    expect(
      await db.shortlist.count({ where: { studentUserId: who.userId } }),
    ).toBe(0);
  });
});
