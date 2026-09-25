import { afterAll, afterEach, describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";

import { testDatabaseUrl } from "./test-database";

const db = createPrismaClient(testDatabaseUrl());

afterAll(() => db.$disconnect());

/** Every lead this file creates uses a 9000… number, so cleanup is exact. */
afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: "919000" } } });
});

async function consentTextId(locale = "en") {
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale, isCurrent: true },
    select: { id: true },
  });
  return consent.id;
}

async function createLead(overrides: Record<string, unknown> = {}) {
  return db.lead.create({
    data: {
      name: "Test Student",
      phone: "919000000001",
      origin: "website_form",
      locale: "en",
      consentTextId: await consentTextId(),
      consentAt: new Date(),
      ...overrides,
    },
  });
}

describe("consent texts", () => {
  it("are seeded for every language the site offers", async () => {
    const rows = await db.consentText.findMany({
      where: { purpose: "lead_form" },
      select: { locale: true, version: true },
    });

    expect(rows.map((row) => row.locale).sort()).toEqual([
      "bn",
      "en",
      "hi",
      "or",
    ]);
    expect(rows.every((row) => row.version === 1)).toBe(true);
  });

  it("allow only one current version per language", async () => {
    const english = await db.consentText.findFirstOrThrow({
      where: { purpose: "lead_form", locale: "en" },
    });

    await expect(
      db.consentText.create({
        data: {
          purpose: "lead_form",
          locale: "en",
          version: english.version + 1,
          text: "A second current version, which must not be allowed.",
        },
      }),
    ).rejects.toThrow();
  });

  it("refuse empty wording, which would be worthless as evidence", async () => {
    await expect(
      db.consentText.create({
        data: {
          purpose: "partner_application",
          locale: "en",
          version: 1,
          text: "   ",
        },
      }),
    ).rejects.toThrow();
  });
});

describe("leads", () => {
  it("give every lead a readable code without the app choosing one", async () => {
    const lead = await createLead();
    expect(lead.code).toMatch(/^LD-\d{6}$/);
  });

  it("never give two leads the same code", async () => {
    const [first, second] = await Promise.all([
      createLead({ phone: "919000000002" }),
      createLead({ phone: "919000000003" }),
    ]);
    expect(first.code).not.toBe(second.code);
  });

  it("start as new, unassigned and counted as one enquiry", async () => {
    const lead = await createLead();
    expect(lead.status).toBe("new");
    expect(lead.enquiryCount).toBe(1);
    expect(lead.phoneVerified).toBe(false);
  });

  it("refuse a second lead with the same number (LEAD-05)", async () => {
    await createLead();
    await expect(createLead({ name: "Someone Else" })).rejects.toThrow();
  });

  it("refuse a number that isn't digits with a country code", async () => {
    await expect(createLead({ phone: "+91 90000 00001" })).rejects.toThrow();
    await expect(createLead({ phone: "9000001" })).rejects.toThrow();
  });

  it("refuse a lead with no name", async () => {
    await expect(createLead({ name: "  " })).rejects.toThrow();
  });

  it("refuse an impossible percentage", async () => {
    await expect(createLead({ percentage: 101 })).rejects.toThrow();
    await expect(createLead({ percentage: -1 })).rejects.toThrow();
  });

  it("refuse a budget that ends below where it starts", async () => {
    await expect(
      createLead({ budgetMin: 300000, budgetMax: 100000 }),
    ).rejects.toThrow();
  });

  it("refuse an enquiry count below one", async () => {
    await expect(createLead({ enquiryCount: 0 })).rejects.toThrow();
  });

  it("refuse a malformed email", async () => {
    await expect(createLead({ email: "not-an-email" })).rejects.toThrow();
  });

  it("allow an anonymised lead to keep its statistics without its identity", async () => {
    const lead = await createLead();
    const anonymised = await db.lead.update({
      where: { id: lead.id },
      data: {
        name: "",
        phone: null,
        whatsappPhone: null,
        email: null,
        anonymisedAt: new Date(),
      },
    });

    expect(anonymised.phone).toBeNull();
    expect(anonymised.enquiryCount).toBe(1);
    expect(anonymised.sourceChannel).toBe("direct");
  });

  it("keep the consent text that was agreed to, and refuse to lose it", async () => {
    const lead = await createLead();
    await expect(
      db.consentText.delete({ where: { id: lead.consentTextId } }),
    ).rejects.toThrow();
  });
});

describe("lead history", () => {
  it("records an enquiry against the lead it belongs to", async () => {
    const lead = await createLead();
    await db.leadEnquiry.create({
      data: {
        leadId: lead.id,
        formType: "inquiry",
        payload: { courseSlug: "btech-cse" },
        locale: "en",
      },
    });

    const enquiries = await db.leadEnquiry.findMany({
      where: { leadId: lead.id },
    });
    expect(enquiries).toHaveLength(1);
    expect(enquiries[0]?.payload).toEqual({ courseSlug: "btech-cse" });
  });

  it("refuses to record a status change without saying what it changed to", async () => {
    const lead = await createLead();
    await expect(
      db.leadActivity.create({
        data: { leadId: lead.id, type: "status_change", note: "moved along" },
      }),
    ).rejects.toThrow();
  });

  it("takes the history with the lead when it is deleted", async () => {
    const lead = await createLead();
    await db.leadActivity.create({
      data: { leadId: lead.id, type: "enquired_again" },
    });

    await db.lead.delete({ where: { id: lead.id } });
    expect(await db.leadActivity.count({ where: { leadId: lead.id } })).toBe(0);
  });
});

describe("removing leads", () => {
  it("records archiving, restoring and erasing in the history", async () => {
    const lead = await createLead();
    for (const type of ["archived", "restored", "erased"] as const) {
      await db.leadActivity.create({ data: { leadId: lead.id, type } });
    }
    expect(await db.leadActivity.count({ where: { leadId: lead.id } })).toBe(3);
  });

  it("has consent wording for leads an admin adds or imports", async () => {
    const text = await db.consentText.findFirst({
      where: { purpose: "admin_import", locale: "en", isCurrent: true },
    });
    expect(text?.text).toMatch(/agreed to be contacted/);
  });

  it("refuses to delete a partner who holds a lead", async () => {
    const partner = await db.user.create({
      data: {
        role: "partner",
        name: "Holding Partner",
        email: `holding-${Date.now()}@example.test`,
        passwordHash: "not-a-real-hash",
      },
    });
    await createLead({ assignedPartnerId: partner.id, assignedAt: new Date() });
    await expect(db.user.delete({ where: { id: partner.id } })).rejects.toThrow(
      /Foreign key constraint/i,
    );
    await db.lead.deleteMany({ where: { assignedPartnerId: partner.id } });
    await db.user.delete({ where: { id: partner.id } });
  });
});

describe("lead imports", () => {
  async function importData(overrides: Record<string, unknown> = {}) {
    const user = await db.user.create({
      data: {
        role: "admin",
        name: "Import Admin",
        email: `leadimport-${Date.now()}-${Math.random()}@example.test`,
        passwordHash: "not-a-real-hash",
      },
    });
    return {
      fileName: "sheet.xlsx",
      headers: ["Name", "Phone"],
      rows: [["Asha", "9876543210"]],
      mapping: {},
      options: {},
      summary: {},
      createdById: user.id,
      ...overrides,
    };
  }

  afterAll(async () => {
    await db.leadImport.deleteMany({
      where: { createdBy: { email: { startsWith: "leadimport-" } } },
    });
    await db.user.deleteMany({
      where: { email: { startsWith: "leadimport-" } },
    });
  });

  it("rejects an import marked applied without the time it was applied", async () => {
    await expect(
      db.leadImport.create({ data: await importData({ status: "applied" }) }),
    ).rejects.toThrow(/lead_imports_applied_has_time/);
  });

  it("accepts an applied import with its time, and a fresh one as previewed", async () => {
    const applied = await db.leadImport.create({
      data: await importData({ status: "applied", appliedAt: new Date() }),
    });
    expect(applied.status).toBe("applied");
    const fresh = await db.leadImport.create({ data: await importData() });
    expect(fresh.status).toBe("previewed");
  });
});
