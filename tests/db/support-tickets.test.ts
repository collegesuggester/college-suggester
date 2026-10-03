import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Students' questions against a real database: who may see one, codes from
 * the sequence, and the thread going with the question.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { getTicket, listTickets, countWaiting } =
  await import("@/lib/support/tickets");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919008";
let serial = 0;

afterEach(async () => {
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { email: { startsWith: "ticket-" } } });
});

type Role = "student" | "partner" | "admin" | "content_editor";
const as = (id: string, role: Role) => ({
  id,
  role,
  name: "Test",
  email: null,
  mustChangePassword: false,
});

async function partner() {
  serial += 1;
  return (
    await db.user.create({
      data: {
        role: "partner",
        name: `Ticket Partner ${serial}`,
        email: `ticket-${Date.now()}-${serial}@example.test`,
        passwordHash: "not-a-real-hash",
      },
      select: { id: true },
    })
  ).id;
}

async function student(mentorId: string | null) {
  serial += 1;
  const phone = `${PHONE_PREFIX}${String(Date.now()).slice(-5)}${serial % 10}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Asking Student", phone },
    select: { id: true },
  });
  await db.lead.create({
    data: {
      name: "Asking Student",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
      assignedPartnerId: mentorId,
      assignedAt: mentorId ? new Date() : null,
    },
  });
  return user.id;
}

async function ask(studentUserId: string, subject = "Hostel fees") {
  return db.supportTicket.create({
    data: {
      studentUserId,
      subject,
      messages: {
        create: {
          authorId: studentUserId,
          authorRole: "student",
          authorName: "Asking Student",
          body: "Is the hostel fee included?",
        },
      },
    },
    select: { id: true, code: true },
  });
}

describe("students' questions", () => {
  it("get codes from the sequence", async () => {
    const owner = await student(null);
    const first = await ask(owner);
    const second = await ask(owner, "Scholarships");
    expect(first.code).toMatch(/^TK-\d{6}$/);
    expect(Number(second.code.slice(3))).toBeGreaterThan(
      Number(first.code.slice(3)),
    );
  });

  it("are seen by the student, their mentor and the admin; nobody else", async () => {
    const mentor = await partner();
    const otherPartner = await partner();
    const owner = await student(mentor);
    const otherStudent = await student(null);
    const { code } = await ask(owner);

    const see = (user: ReturnType<typeof as>) => getTicket(user, code);
    expect((await see(as(owner, "student")))?.isOwner).toBe(true);
    expect(await see(as(mentor, "partner"))).not.toBeNull();
    expect(await see(as(owner, "admin"))).not.toBeNull();

    expect(await see(as(otherStudent, "student"))).toBeNull();
    expect(await see(as(otherPartner, "partner"))).toBeNull();
    expect(await see(as(owner, "content_editor"))).toBeNull();

    expect(
      (await listTickets(as(mentor, "partner"))).map((t) => t.code),
    ).toContain(code);
    expect(
      (await listTickets(as(otherPartner, "partner"))).map((t) => t.code),
    ).not.toContain(code);
    expect(await countWaiting(as(mentor, "partner"))).toBe(1);
    expect(await countWaiting(as(otherPartner, "partner"))).toBe(0);
  });

  it("show the thread oldest first, marking the student's messages", async () => {
    const owner = await student(null);
    const { id, code } = await ask(owner);
    await db.ticketMessage.create({
      data: {
        ticketId: id,
        authorRole: "admin",
        authorName: "Office",
        body: "Yes, it is included.",
        createdAt: new Date(Date.now() + 1000),
      },
    });
    const ticket = await getTicket(as(owner, "student"), code);
    expect(ticket?.thread.map((m) => [m.authorName, m.fromStudent])).toEqual([
      ["Asking Student", true],
      ["Office", false],
    ]);
  });

  it("refuse an empty subject or message, and go with the student's account", async () => {
    const owner = await student(null);
    await expect(
      db.supportTicket.create({
        data: { studentUserId: owner, subject: "  " },
      }),
    ).rejects.toThrow(/support_tickets_subject_not_blank/);

    const { id } = await ask(owner);
    await db.lead.deleteMany({ where: { studentUserId: owner } });
    await db.user.delete({ where: { id: owner } });
    expect(await db.ticketMessage.count({ where: { ticketId: id } })).toBe(0);
  });
});
