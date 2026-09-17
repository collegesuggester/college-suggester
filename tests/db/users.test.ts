import { afterAll, afterEach, describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";

import { testDatabaseUrl } from "./test-database";

const db = createPrismaClient(testDatabaseUrl());

afterAll(() => db.$disconnect());

/** Everything here uses example.test addresses, so cleanup is exact. */
afterEach(async () => {
  await db.user.deleteMany({ where: { email: { endsWith: "@example.test" } } });
  await db.user.deleteMany({ where: { phone: { startsWith: "919100" } } });
});

function staff(overrides: Record<string, unknown> = {}) {
  return db.user.create({
    data: {
      role: "admin",
      name: "Test Staff",
      email: "staff@example.test",
      passwordHash: "$argon2id$not-a-real-hash",
      ...overrides,
    },
  });
}

describe("users", () => {
  it("creates staff as active, with no forced password change", async () => {
    const user = await staff();
    expect(user.status).toBe("active");
    expect(user.mustChangePassword).toBe(false);
    expect(user.preferredLocale).toBe("en");
  });

  it("refuses staff without an email or a password", async () => {
    await expect(staff({ email: null })).rejects.toThrow();
    await expect(staff({ passwordHash: null })).rejects.toThrow();
  });

  it("refuses a student without a phone number", async () => {
    await expect(
      db.user.create({
        data: { role: "student", name: "No Phone", email: null },
      }),
    ).rejects.toThrow();
  });

  it("lets a student exist with a phone and no password", async () => {
    const student = await db.user.create({
      data: { role: "student", name: "OTP Student", phone: "919100000001" },
    });
    expect(student.passwordHash).toBeNull();
  });

  it("treats one email as one account, whatever the capitalisation", async () => {
    await staff({ email: "person@example.test" });
    await expect(
      staff({ email: "Person@Example.test", name: "Same Person" }),
    ).rejects.toThrow();
  });

  it("refuses a malformed email or phone", async () => {
    await expect(staff({ email: "not-an-email" })).rejects.toThrow();
    await expect(
      db.user.create({
        data: { role: "student", name: "Bad Phone", phone: "+91 91000" },
      }),
    ).rejects.toThrow();
  });

  it("refuses a nameless account", async () => {
    await expect(staff({ name: "   " })).rejects.toThrow();
  });
});

describe("sessions", () => {
  it("refuses a session that expires before it begins", async () => {
    const user = await staff();
    await expect(
      db.session.create({
        data: {
          userId: user.id,
          tokenHash: "hash-in-the-past",
          expiresAt: new Date("2020-01-01"),
        },
      }),
    ).rejects.toThrow();
  });

  it("refuses two sessions with the same token", async () => {
    const user = await staff();
    const data = {
      userId: user.id,
      tokenHash: "the-same-hash",
      expiresAt: new Date(Date.now() + 60_000),
    };

    await db.session.create({ data });
    await expect(db.session.create({ data })).rejects.toThrow();
  });

  it("takes a person's sessions with them when the account is deleted", async () => {
    const user = await staff();
    await db.session.create({
      data: {
        userId: user.id,
        tokenHash: "hash-to-be-removed",
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await db.user.delete({ where: { id: user.id } });
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("lead assignment", () => {
  async function lead(overrides: Record<string, unknown> = {}) {
    const consent = await db.consentText.findFirstOrThrow({
      where: { purpose: "lead_form", locale: "en", isCurrent: true },
      select: { id: true },
    });
    return db.lead.create({
      data: {
        name: "Assignment Test",
        phone: "919100000009",
        origin: "website_form",
        locale: "en",
        consentTextId: consent.id,
        consentAt: new Date(),
        ...overrides,
      },
    });
  }

  afterEach(async () => {
    await db.lead.deleteMany({ where: { phone: { startsWith: "919100" } } });
  });

  it("refuses half an assignment, which would look assigned but not be", async () => {
    const partner = await staff({
      role: "partner",
      email: "partner@example.test",
    });

    await expect(lead({ assignedPartnerId: partner.id })).rejects.toThrow();
    await expect(lead({ assignedAt: new Date() })).rejects.toThrow();
  });

  it("accepts a whole assignment", async () => {
    const partner = await staff({
      role: "partner",
      email: "partner@example.test",
    });
    const assigned = await lead({
      assignedPartnerId: partner.id,
      assignedAt: new Date(),
    });

    expect(assigned.assignedPartnerId).toBe(partner.id);
    expect(assigned.partnerSeenAt).toBeNull(); // shows the NEW badge
  });

  it("refuses to record that an unassigned lead was seen by a partner", async () => {
    await expect(lead({ partnerSeenAt: new Date() })).rejects.toThrow();
  });

  it("refuses to delete a partner who is holding leads", async () => {
    // A partner who leaves is suspended and their leads reassigned (PRT-10).
    // Deleting the account would leave leads pointing at nobody, so the
    // database refuses it outright rather than quietly losing the assignment.
    const partner = await staff({
      role: "partner",
      email: "partner@example.test",
    });
    await lead({ assignedPartnerId: partner.id, assignedAt: new Date() });

    await expect(
      db.user.delete({ where: { id: partner.id } }),
    ).rejects.toThrow();
  });

  it("allows deleting a partner who holds nothing", async () => {
    const partner = await staff({
      role: "partner",
      email: "partner@example.test",
    });

    await expect(
      db.user.delete({ where: { id: partner.id } }),
    ).resolves.toMatchObject({ id: partner.id });
  });
});
