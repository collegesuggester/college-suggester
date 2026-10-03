import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * A partner's payment link against a real database: who gets the sale, and
 * when an unassigned student becomes the partner's.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { applyPartnerLink } = await import("@/lib/payments/partner-credit");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919006";
let serial = 0;

afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  const partners = await db.user.findMany({
    where: { email: { startsWith: "credit-partner-" } },
    select: { id: true },
  });
  const ids = partners.map((p) => p.id);
  await db.partnerProfile.deleteMany({ where: { userId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
});

async function partner(status: "active" | "suspended" = "active") {
  serial += 1;
  const user = await db.user.create({
    data: {
      role: "partner",
      name: `Credit Partner ${serial}`,
      email: `credit-partner-${Date.now()}-${serial}@example.test`,
      passwordHash: "not-a-real-hash",
      status,
    },
    select: { id: true },
  });
  const profile = await db.partnerProfile.create({
    data: { userId: user.id, languages: ["en"] },
    select: { code: true },
  });
  return { id: user.id, code: profile.code };
}

async function lead(assignedPartnerId: string | null = null) {
  serial += 1;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  return db.lead.create({
    data: {
      name: "Credit Test",
      phone: `${PHONE_PREFIX}${String(Date.now()).slice(-5)}${serial % 10}`,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      assignedPartnerId,
      assignedAt: assignedPartnerId ? new Date() : null,
    },
    select: { id: true },
  });
}

describe("a partner's payment link", () => {
  it("credits the partner whose own student used it", async () => {
    const p = await partner();
    const l = await lead(p.id);
    expect(await applyPartnerLink(l.id, p.code)).toBe(p.id);
  });

  it("gives a student with no partner to the partner who sent the link", async () => {
    const p = await partner();
    const l = await lead();
    expect(await applyPartnerLink(l.id, p.code.toLowerCase())).toBe(p.id);

    const after = await db.lead.findUniqueOrThrow({
      where: { id: l.id },
      select: {
        assignedPartnerId: true,
        assignedAt: true,
        assignments: { select: { partnerId: true, reason: true } },
        activities: { select: { type: true, note: true } },
      },
    });
    expect(after.assignedPartnerId).toBe(p.id);
    expect(after.assignedAt).toBeInstanceOf(Date);
    expect(after.assignments).toEqual([
      { partnerId: p.id, reason: "Student used this partner's payment link" },
    ]);
    expect(after.activities).toContainEqual({
      type: "assigned",
      note: expect.stringContaining(p.code),
    });
  });

  it("never takes another partner's student", async () => {
    const owner = await partner();
    const other = await partner();
    const l = await lead(owner.id);
    expect(await applyPartnerLink(l.id, other.code)).toBeNull();
    expect(
      (
        await db.lead.findUniqueOrThrow({
          where: { id: l.id },
          select: { assignedPartnerId: true },
        })
      ).assignedPartnerId,
    ).toBe(owner.id);
  });

  it("does nothing for a suspended partner, an unknown code or rubbish", async () => {
    const suspended = await partner("suspended");
    const l = await lead();
    expect(await applyPartnerLink(l.id, suspended.code)).toBeNull();
    expect(await applyPartnerLink(l.id, "PT-999999")).toBeNull();
    expect(await applyPartnerLink(l.id, "<script>")).toBeNull();
    expect(await applyPartnerLink(l.id, null)).toBeNull();
    expect(
      (
        await db.lead.findUniqueOrThrow({
          where: { id: l.id },
          select: { assignedPartnerId: true },
        })
      ).assignedPartnerId,
    ).toBeNull();
  });
});
