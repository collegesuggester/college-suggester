import { afterAll, afterEach, describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";

import { testDatabaseUrl } from "./test-database";

const db = createPrismaClient(testDatabaseUrl());

afterAll(() => db.$disconnect());

afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: "919200" } } });
  await db.partnerApplication.deleteMany({
    where: { email: { endsWith: "@partners.test" } },
  });
  await db.partnerProfile.deleteMany({
    where: { user: { email: { endsWith: "@partners.test" } } },
  });
  await db.user.deleteMany({
    where: { email: { endsWith: "@partners.test" } },
  });
});

async function consentId(purpose: "partner_application" | "lead_form") {
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose, locale: "en", isCurrent: true },
    select: { id: true },
  });
  return consent.id;
}

async function application(overrides: Record<string, unknown> = {}) {
  return db.partnerApplication.create({
    data: {
      name: "Test Applicant",
      phone: "919200000001",
      email: "applicant@partners.test",
      city: "Cuttack",
      consentTextId: await consentId("partner_application"),
      consentAt: new Date(),
      ...overrides,
    },
  });
}

async function partnerUser(email = "partner@partners.test") {
  return db.user.create({
    data: {
      role: "partner",
      name: "Test Partner",
      email,
      passwordHash: "$argon2id$not-a-real-hash",
    },
  });
}

describe("partner applications", () => {
  it("arrive as new, with the documents not yet checked", async () => {
    const created = await application();
    expect(created.status).toBe("new");
    expect(created.documentsVerified).toBe(false);
    expect(created.userId).toBeNull();
  });

  it("refuse an applicant we couldn't reply to", async () => {
    await expect(application({ phone: "12345" })).rejects.toThrow();
    await expect(application({ email: "not-an-email" })).rejects.toThrow();
    await expect(application({ name: "  " })).rejects.toThrow();
  });

  it("refuse impossible experience", async () => {
    await expect(application({ experienceYears: 99 })).rejects.toThrow();
    await expect(application({ experienceYears: -1 })).rejects.toThrow();
  });

  it("allow one open application per email, whatever the capitalisation", async () => {
    await application();
    await expect(
      application({ email: "Applicant@Partners.test", phone: "919200000002" }),
    ).rejects.toThrow();
  });

  it("allow a fresh application once the last one was decided", async () => {
    const first = await application();
    await db.partnerApplication.update({
      where: { id: first.id },
      data: { status: "rejected", rejectionReason: "Not enough experience" },
    });

    await expect(application({ phone: "919200000003" })).resolves.toMatchObject(
      { status: "new" },
    );
  });

  it("refuse a rejection with no reason the applicant could be given", async () => {
    const created = await application();
    await expect(
      db.partnerApplication.update({
        where: { id: created.id },
        data: { status: "rejected" },
      }),
    ).rejects.toThrow();
  });

  it("refuse an approval with no account behind it", async () => {
    const created = await application();
    await expect(
      db.partnerApplication.update({
        where: { id: created.id },
        data: { status: "approved" },
      }),
    ).rejects.toThrow();
  });

  it("refuse 'documents verified' without saying who checked them (PRT-13)", async () => {
    const created = await application();
    await expect(
      db.partnerApplication.update({
        where: { id: created.id },
        data: { documentsVerified: true },
      }),
    ).rejects.toThrow();
  });
});

describe("partner profiles", () => {
  it("give every partner a readable code without the app choosing one", async () => {
    const user = await partnerUser();
    const profile = await db.partnerProfile.create({
      data: { userId: user.id },
    });
    expect(profile.code).toMatch(/^PT-\d{3,}$/);
  });

  it("refuse a suspension reason without a suspension time", async () => {
    const user = await partnerUser();
    await expect(
      db.partnerProfile.create({
        data: { userId: user.id, suspendedReason: "No reason on file" },
      }),
    ).rejects.toThrow();
  });
});

describe("lead assignments", () => {
  async function lead() {
    return db.lead.create({
      data: {
        name: "Assigned Student",
        phone: "919200000099",
        origin: "website_form",
        locale: "en",
        consentTextId: await consentId("lead_form"),
        consentAt: new Date(),
      },
    });
  }

  it("allow only one current assignment per lead", async () => {
    const [first, second, admin] = await Promise.all([
      partnerUser("one@partners.test"),
      partnerUser("two@partners.test"),
      partnerUser("admin@partners.test"),
    ]);
    const student = await lead();

    await db.leadAssignment.create({
      data: { leadId: student.id, partnerId: first.id, assignedById: admin.id },
    });
    await expect(
      db.leadAssignment.create({
        data: {
          leadId: student.id,
          partnerId: second.id,
          assignedById: admin.id,
        },
      }),
    ).rejects.toThrow();
  });

  it("keep the history once an assignment is closed", async () => {
    const [first, second, admin] = await Promise.all([
      partnerUser("one@partners.test"),
      partnerUser("two@partners.test"),
      partnerUser("admin@partners.test"),
    ]);
    const student = await lead();

    const earlier = await db.leadAssignment.create({
      data: { leadId: student.id, partnerId: first.id, assignedById: admin.id },
    });
    await db.leadAssignment.update({
      where: { id: earlier.id },
      data: { unassignedAt: new Date() },
    });
    await db.leadAssignment.create({
      data: {
        leadId: student.id,
        partnerId: second.id,
        assignedById: admin.id,
      },
    });

    expect(
      await db.leadAssignment.count({ where: { leadId: student.id } }),
    ).toBe(2);
  });

  it("refuse to end an assignment before it began", async () => {
    const [partner, admin] = await Promise.all([
      partnerUser("one@partners.test"),
      partnerUser("admin@partners.test"),
    ]);
    const student = await lead();

    await expect(
      db.leadAssignment.create({
        data: {
          leadId: student.id,
          partnerId: partner.id,
          assignedById: admin.id,
          assignedAt: new Date("2026-09-18"),
          unassignedAt: new Date("2026-09-01"),
        },
      }),
    ).rejects.toThrow();
  });
});
