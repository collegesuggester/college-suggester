import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Orders and payments against a real database (PAY-01, PAY-04): the code the
 * checkout runs, with the app's database swapped for the test database.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { createPlanOrder, getStudentOrder, markOrderPaid, recordFailedPayment } =
  await import("@/lib/payments/orders");
const {
  listOrdersForLead,
  listPaymentsForAdmin,
  listStudentPayments,
  listStudentSubscriptions,
  getPaymentStats,
} = await import("@/lib/payments/payment-lists");
const { EMPTY_PAYMENT_FILTERS } = await import("@/lib/payments/admin-filters");

afterAll(() => db.$disconnect());

/** Every student this file creates has a 919001… number, so cleanup is exact. */
const PHONE_PREFIX = "919001";

afterEach(async () => {
  const users = await db.user.findMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  const orders = { studentUserId: { in: ids } };
  await db.subscription.deleteMany({ where: { studentUserId: { in: ids } } });
  await db.payment.deleteMany({ where: { order: orders } });
  await db.order.deleteMany({ where: orders });
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
});

const practice = {
  name: "practice" as const,
  async createOrder({ code }: { code: string }) {
    return { gatewayOrderId: `practice_${code}` };
  },
};

let serial = 0;
async function student(leadStatus: "new" | "admission_processing" = "new") {
  serial += 1;
  const phone = `${PHONE_PREFIX}${String(Date.now()).slice(-4)}${String(serial).padStart(2, "0")}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Order Test", phone },
    select: { id: true },
  });
  const lead = await db.lead.create({
    data: {
      name: "Order Test",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      status: leadStatus,
      studentUserId: user.id,
    },
    select: { id: true, code: true },
  });
  return { userId: user.id, leadId: lead.id, leadCode: lead.code };
}

async function newOrder(who: { userId: string; leadId: string }) {
  const result = await createPlanOrder({
    studentUserId: who.userId,
    leadId: who.leadId,
    planSlug: "standard",
    locale: "en",
    gateway: practice,
  });
  if (!result.ok) throw new Error("no order");
  return db.order.findUniqueOrThrow({
    where: { code: result.code },
    select: {
      id: true,
      code: true,
      amountPaise: true,
      status: true,
      gatewayOrderId: true,
      planSnapshot: true,
    },
  });
}

const actor = { id: null, name: "Order test", role: null };

function pay(order: { id: string; amountPaise: number }, paymentId: string) {
  return markOrderPaid({
    orderId: order.id,
    gatewayPaymentId: paymentId,
    method: "upi",
    amountPaise: order.amountPaise,
    actor,
  });
}

describe("making an order", () => {
  it("takes the price from the plan and freezes what was bought", async () => {
    const order = await newOrder(await student());
    const plan = await db.plan.findUniqueOrThrow({
      where: { slug: "standard" },
      select: { pricePaise: true },
    });

    expect(order.code).toMatch(/^ORD-\d{4}-\d{6}$/);
    expect(order.amountPaise).toBe(plan.pricePaise);
    expect(order.status).toBe("created");
    expect(order.gatewayOrderId).toBe(`practice_${order.code}`);
    expect(order.planSnapshot).toMatchObject({
      slug: "standard",
      pricePaise: plan.pricePaise,
    });
  });

  it("refuses a plan that isn't live", async () => {
    const who = await student();
    const result = await createPlanOrder({
      studentUserId: who.userId,
      leadId: who.leadId,
      planSlug: "no-such-plan",
      locale: "en",
      gateway: practice,
    });
    expect(result).toEqual({ ok: false, reason: "noPlan" });
  });
});

describe("a successful payment", () => {
  it("marks the order paid, starts the plan and moves the lead to Paid", async () => {
    const who = await student();
    const order = await newOrder(who);

    expect(await pay(order, `pay_${order.code}`)).toEqual({
      status: "paid",
      code: order.code,
    });

    const after = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      select: {
        status: true,
        paidAt: true,
        payments: { select: { status: true, amountPaise: true } },
        subscription: { select: { status: true, studentUserId: true } },
        lead: {
          select: {
            status: true,
            activities: { select: { type: true, toStatus: true, note: true } },
          },
        },
      },
    });
    expect(after.status).toBe("paid");
    expect(after.paidAt).toBeInstanceOf(Date);
    expect(after.payments).toEqual([
      { status: "captured", amountPaise: order.amountPaise },
    ]);
    expect(after.subscription).toEqual({
      status: "active",
      studentUserId: who.userId,
    });
    expect(after.lead.status).toBe("subscription_purchased");
    expect(after.lead.activities).toContainEqual({
      type: "status_change",
      toStatus: "subscription_purchased",
      note: expect.stringContaining(order.code),
    });
    expect(
      await db.auditLog.count({
        where: { action: "payment.received", entityId: order.id },
      }),
    ).toBe(1);
  });

  it("is recorded once, however often it is reported", async () => {
    const order = await newOrder(await student());
    await pay(order, `pay_${order.code}`);

    // The same payment again (browser and webhook both report it)…
    expect((await pay(order, `pay_${order.code}`)).status).toBe("alreadyPaid");
    // …or a second payment id for an order already paid.
    expect((await pay(order, `pay2_${order.code}`)).status).toBe("alreadyPaid");

    expect(await db.payment.count({ where: { orderId: order.id } })).toBe(1);
    expect(await db.subscription.count({ where: { orderId: order.id } })).toBe(
      1,
    );
  });

  it("can't be counted twice even when two reports arrive together", async () => {
    const order = await newOrder(await student());
    const results = await Promise.all([
      pay(order, `pay_a_${order.code}`),
      pay(order, `pay_b_${order.code}`),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      "alreadyPaid",
      "paid",
    ]);
    expect(await db.subscription.count({ where: { orderId: order.id } })).toBe(
      1,
    );
  });

  it("is refused for a different amount than the order", async () => {
    const order = await newOrder(await student());
    const result = await markOrderPaid({
      orderId: order.id,
      gatewayPaymentId: `pay_${order.code}`,
      method: "upi",
      amountPaise: 100,
      actor,
    });

    expect(result).toEqual({ status: "amountMismatch" });
    const after = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      select: { status: true },
    });
    expect(after.status).toBe("created");
  });

  it("never sends a lead backwards from admission in progress", async () => {
    const who = await student("admission_processing");
    const order = await newOrder(who);
    await pay(order, `pay_${order.code}`);

    const lead = await db.lead.findUniqueOrThrow({
      where: { id: who.leadId },
      select: { status: true },
    });
    expect(lead.status).toBe("admission_processing");
  });
});

describe("a declined payment", () => {
  it("keeps the order open, so the student can try again", async () => {
    const who = await student();
    const order = await newOrder(who);
    await recordFailedPayment({
      orderId: order.id,
      gatewayPaymentId: `fail_${order.code}`,
      method: "upi",
      amountPaise: order.amountPaise,
      reason: "Declined by the bank",
    });

    const seen = await getStudentOrder(order.code, who.userId);
    expect(seen?.status).toBe("created");
    expect(seen?.lastAttemptFailed).toBe(true);

    expect((await pay(order, `pay_${order.code}`)).status).toBe("paid");
    expect((await getStudentOrder(order.code, who.userId))?.status).toBe(
      "paid",
    );
  });
});

describe("who can see an order", () => {
  it("only the student who made it", async () => {
    const owner = await student();
    const someoneElse = await student();
    const order = await newOrder(owner);

    expect(await getStudentOrder(order.code, owner.userId)).not.toBeNull();
    expect(await getStudentOrder(order.code, someoneElse.userId)).toBeNull();
  });
});

describe("rules the database keeps itself", () => {
  it("refuses a zero amount and a paid order with no payment time", async () => {
    const order = await newOrder(await student());

    await expect(
      db.order.update({ where: { id: order.id }, data: { amountPaise: 0 } }),
    ).rejects.toThrow(/orders_amount_positive/);
    await expect(
      db.order.update({ where: { id: order.id }, data: { status: "paid" } }),
    ).rejects.toThrow(/orders_paid_has_time/);
  });

  it("won't delete a lead or student who has an order", async () => {
    const who = await student();
    await newOrder(who);

    await expect(
      db.lead.delete({ where: { id: who.leadId } }),
    ).rejects.toThrow();
    await expect(
      db.user.delete({ where: { id: who.userId } }),
    ).rejects.toThrow();
  });
});

describe("reading orders back", () => {
  it("gives a student their own payments and plans, and nobody else's", async () => {
    const owner = await student();
    const someoneElse = await student();
    const paid = await newOrder(owner);
    await pay(paid, `pay_${paid.code}`);
    const open = await newOrder(owner);
    await newOrder(someoneElse);

    const payments = await listStudentPayments(owner.userId);
    expect(payments.map((p) => p.code)).toEqual([open.code, paid.code]);
    expect(payments.map((p) => p.status)).toEqual(["created", "paid"]);

    const plans = await listStudentSubscriptions(owner.userId);
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      orderCode: paid.code,
      status: "active",
      planName: "Standard",
    });
    expect(plans[0]?.features.length).toBeGreaterThan(0);
  });

  it("lets the admin find an order by its code, the lead code or the number", async () => {
    const who = await student();
    const order = await newOrder(who);
    await pay(order, `pay_${order.code}`);
    const phone = (await db.lead.findUniqueOrThrow({
      where: { id: who.leadId },
      select: { phone: true },
    }))!.phone!;

    for (const q of [order.code.toLowerCase(), who.leadCode, phone.slice(2)]) {
      const found = await listPaymentsForAdmin({ ...EMPTY_PAYMENT_FILTERS, q });
      expect(
        found.items.map((o) => o.code),
        q,
      ).toEqual([order.code]);
      expect(found.collectedPaise, q).toBe(order.amountPaise);
      expect(found.paidCount, q).toBe(1);
    }
    expect((await listOrdersForLead(who.leadCode)).map((o) => o.code)).toEqual([
      order.code,
    ]);
  });

  it("counts only paid orders in the money collected", async () => {
    const who = await student();
    const paid = await newOrder(who);
    await pay(paid, `pay_${paid.code}`);
    await newOrder(who);

    const view = await listPaymentsForAdmin({
      ...EMPTY_PAYMENT_FILTERS,
      q: who.leadCode,
    });
    expect(view.total).toBe(2);
    expect(view.paidCount).toBe(1);
    expect(view.collectedPaise).toBe(paid.amountPaise);

    const unpaidOnly = await listPaymentsForAdmin({
      ...EMPTY_PAYMENT_FILTERS,
      q: who.leadCode,
      status: "created",
    });
    expect(unpaidOnly.total).toBe(1);
    expect(unpaidOnly.collectedPaise).toBe(0);
  });
});

describe("the dashboard's money figures", () => {
  it("adds a payment to this month and flags a paying student with no mentor", async () => {
    const before = await getPaymentStats();
    const who = await student();
    const order = await newOrder(who);
    await pay(order, `pay_${order.code}`);

    const after = await getPaymentStats();
    expect(after.collectedThisMonthPaise - before.collectedThisMonthPaise).toBe(
      order.amountPaise,
    );
    expect(after.plansSoldThisMonth - before.plansSoldThisMonth).toBe(1);
    expect(after.paidWithoutMentor - before.paidWithoutMentor).toBe(1);

    // An unpaid order is not money, and not a student to chase.
    await newOrder(await student());
    const unchanged = await getPaymentStats();
    expect(unchanged.collectedThisMonthPaise).toBe(
      after.collectedThisMonthPaise,
    );
    expect(unchanged.paidWithoutMentor).toBe(after.paidWithoutMentor);
  });
});
