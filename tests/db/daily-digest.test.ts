import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * The morning reminders against a real database: the right students in
 * each partner's list, and never twice on the same day. Emails go to the
 * server log here (no provider set up), which the test reads.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { runDailyDigest } = await import("@/lib/reminders/digest");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919007";
let serial = 0;

afterEach(async () => {
  vi.restoreAllMocks();
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { email: { startsWith: "digest-" } } });
  await db.scheduledRun.deleteMany({ where: { job: "daily-digest" } });
});

async function partner() {
  serial += 1;
  return db.user.create({
    data: {
      role: "partner",
      name: `Digest Partner ${serial}`,
      email: `digest-${Date.now()}-${serial}@example.test`,
      passwordHash: "not-a-real-hash",
    },
    select: { id: true, name: true, email: true },
  });
}

async function lead(
  partnerId: string,
  data: {
    name: string;
    status?: "new" | "contacted" | "not_interested";
    followUp?: string;
    assignedAt?: string;
  },
) {
  serial += 1;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  return db.lead.create({
    data: {
      name: data.name,
      phone: `${PHONE_PREFIX}${String(Date.now()).slice(-4)}${String(serial).padStart(2, "0")}`,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      status: data.status ?? "contacted",
      assignedPartnerId: partnerId,
      assignedAt: new Date(data.assignedAt ?? "2030-01-14T09:00:00+05:30"),
      partnerSeenAt: new Date(),
      nextFollowUpAt: data.followUp ? new Date(data.followUp) : null,
    },
    select: { code: true },
  });
}

/** What the run "emailed": the server log lines, since no provider is set. */
function captureEmails() {
  const sent: string[] = [];
  vi.spyOn(console, "info").mockImplementation((text: unknown) => {
    sent.push(String(text));
  });
  return sent;
}

const NOW = new Date("2030-01-15T08:00:00+05:30");

describe("runDailyDigest", () => {
  it("tells each partner who to call today, who is overdue and who was never called", async () => {
    const p = await partner();
    const today = await lead(p.id, {
      name: "Due Today",
      followUp: "2030-01-15T11:00:00+05:30",
    });
    const late = await lead(p.id, {
      name: "Overdue One",
      followUp: "2030-01-13T11:00:00+05:30",
    });
    const fresh = await lead(p.id, {
      name: "Never Called",
      status: "new",
      assignedAt: "2030-01-13T09:00:00+05:30",
    });
    await lead(p.id, {
      name: "Closed Case",
      status: "not_interested",
      followUp: "2030-01-10T11:00:00+05:30",
    });
    await lead(p.id, {
      name: "Just Given",
      status: "new",
      assignedAt: "2030-01-15T07:00:00+05:30",
    });

    const sent = captureEmails();
    const result = await runDailyDigest(NOW);
    expect(result).toMatchObject({ status: "sent", day: "2030-01-15" });

    const mine = sent.find((text) => text.includes(`To: ${p.email}`));
    expect(mine).toBeDefined();
    expect(mine).toContain(`Follow-ups due today:\n- ${today.code}: Due Today`);
    expect(mine).toContain(`- ${late.code}: Overdue One (due 2030-01-13)`);
    expect(mine).toContain(`- ${fresh.code}: Never Called`);
    // Closed students and ones given an hour ago are left alone.
    expect(mine).not.toContain("Closed Case");
    expect(mine).not.toContain("Just Given");

    // The admin summary goes out too (to the log while email isn't set up).
    expect(sent.some((text) => text.includes("Needs attention:"))).toBe(true);
  });

  it("sends nothing to a partner with nothing to do", async () => {
    const p = await partner();
    await lead(p.id, {
      name: "Far Future",
      followUp: "2030-02-01T11:00:00+05:30",
    });
    const sent = captureEmails();
    await runDailyDigest(NOW);
    expect(sent.some((text) => text.includes(`To: ${p.email}`))).toBe(false);
  });

  it("runs once a day, however often it is called", async () => {
    captureEmails();
    expect((await runDailyDigest(NOW)).status).toBe("sent");
    expect(await runDailyDigest(new Date("2030-01-15T20:00:00+05:30"))).toEqual(
      {
        status: "skipped",
        day: "2030-01-15",
      },
    );
    // The next Indian day is a new day.
    expect(
      (await runDailyDigest(new Date("2030-01-16T08:00:00+05:30"))).status,
    ).toBe("sent");
  });
});
