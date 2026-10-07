import { createHmac } from "node:crypto";

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Refunds against a real database (ADM-03): the guarded reservation, the
 * plan ending on a full refund, Razorpay accepting, refusing or failing
 * later, and a refund made in the Razorpay dashboard. Nothing here reaches
 * Razorpay: its answers come from stand-ins.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));
// The refund email reads the student's language through next-intl.
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));

const { createPlanOrder, getStudentOrder, markOrderPaid } =
  await import("@/lib/payments/orders");
const { refundOrder, settleGatewayRefund } =
  await import("@/lib/payments/refunds");
const { handleRazorpayWebhook } =
  await import("@/lib/payments/razorpay-settle");
const { listPaymentsForAdmin, listOrdersForLead } =
  await import("@/lib/payments/payment-lists");
const { EMPTY_PAYMENT_FILTERS } = await import("@/lib/payments/admin-filters");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919009";
const KEYS = { keyId: "rzp_test_refund", keySecret: "key_secret_refund" };
const SECRET = "whsec_refund_test";

afterEach(async () => {
  const users = await db.user.findMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  const orders = { studentUserId: { in: ids } };
  await db.subscription.deleteMany({ where: { studentUserId: { in: ids } } });
  await db.payment.deleteMany({ where: { order: orders } });
  // Refunds go with their order.
  await db.order.deleteMany({ where: orders });
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.user.deleteMany({
    where: { email: { startsWith: "refund-admin-" } },
  });
  await db.webhookEvent.deleteMany({
    where: { eventId: { startsWith: "evt_refundtest_" } },
  });
});

let serial = 0;
function unique() {
  serial += 1;
  return `${String(Date.now()).slice(-4)}${String(serial).padStart(2, "0")}`;
}

async function admin() {
  const user = await db.user.create({
    data: {
      role: "admin",
      name: "Refund Admin",
      email: `refund-admin-${unique()}-${Math.random()}@example.test`,
      passwordHash: "not-a-real-hash",
    },
    select: { id: true, name: true, role: true },
  });
  return user;
}

/** A student whose Standard plan is paid, through `gateway`. */
async function paidOrder(gateway: "practice" | "razorpay" | "offline") {
  const tag = unique();
  const phone = `${PHONE_PREFIX}${tag}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Refund Test", phone },
    select: { id: true },
  });
  const lead = await db.lead.create({
    data: {
      name: "Refund Test",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
    },
    select: { id: true, code: true },
  });
  const made = await createPlanOrder({
    studentUserId: user.id,
    leadId: lead.id,
    planSlug: "standard",
    locale: "en",
    gateway: {
      name: gateway === "razorpay" ? "razorpay" : "practice",
      createOrder: async ({ code }) => ({
        gatewayOrderId: `${gateway}_${code}`,
      }),
    },
  });
  if (!made.ok) throw new Error("no order");
  const order = await db.order.update({
    where: { code: made.code },
    // An offline order is recorded by an admin; the gateway is all that matters here.
    data:
      gateway === "offline" ? { gateway: "offline", gatewayOrderId: null } : {},
    select: { id: true, code: true, amountPaise: true },
  });
  const paymentId =
    gateway === "razorpay" ? `pay_refund${tag}` : `${gateway}_${tag}`;
  const paid = await markOrderPaid({
    orderId: order.id,
    gatewayPaymentId: paymentId,
    method: gateway === "offline" ? "cash" : "upi",
    amountPaise: order.amountPaise,
    actor: { id: null, name: "Refund test", role: null },
  });
  expect(paid.status).toBe("paid");
  return {
    ...order,
    paymentId,
    leadId: lead.id,
    leadCode: lead.code,
    userId: user.id,
  };
}

async function state(orderId: string) {
  return db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      status: true,
      refundedPaise: true,
      subscription: { select: { status: true } },
      refunds: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          status: true,
          amountPaise: true,
          method: true,
          gatewayRefundId: true,
          processedAt: true,
        },
      },
    },
  });
}

describe("refunding a practice payment", () => {
  it("gives everything back, ends the plan and says so in the history", async () => {
    const order = await paidOrder("practice");
    const by = await admin();
    const result = await refundOrder({
      orderId: order.id,
      amountPaise: order.amountPaise,
      reason: "Admission cancelled",
      method: null,
      reference: null,
      actor: by,
    });
    expect(result).toMatchObject({ ok: true, status: "processed" });

    const after = await state(order.id);
    expect(after.status).toBe("refunded");
    expect(after.refundedPaise).toBe(order.amountPaise);
    expect(after.subscription?.status).toBe("cancelled");
    expect(after.refunds).toHaveLength(1);
    expect(after.refunds[0]).toMatchObject({
      status: "processed",
      method: "practice",
    });
    expect(after.refunds[0]?.processedAt).not.toBeNull();
    expect(after.refunds[0]?.gatewayRefundId).toMatch(/^practice_rfnd_/);

    const history = await db.leadActivity.findFirstOrThrow({
      where: { leadId: order.leadId, note: { startsWith: "Refunded" } },
      select: { note: true, actorUserId: true },
    });
    expect(history.note).toContain("Admission cancelled");
    expect(history.note).toContain("Plan ended.");
    expect(history.actorUserId).toBe(by.id);
    expect(
      await db.auditLog.count({
        where: { action: "payment.refund", entityId: order.id },
      }),
    ).toBe(1);
  });

  it("refunds in parts, keeps the plan, and never more than was paid", async () => {
    const order = await paidOrder("practice");
    const by = await admin();
    const part = Math.floor(order.amountPaise / 4);
    const refund = (amountPaise: number) =>
      refundOrder({
        orderId: order.id,
        amountPaise,
        reason: "Partly refunded",
        method: null,
        reference: null,
        actor: by,
      });

    expect((await refund(part)).ok).toBe(true);
    let after = await state(order.id);
    expect(after.status).toBe("partially_refunded");
    expect(after.subscription?.status).toBe("active");

    expect(await refund(order.amountPaise)).toEqual({
      ok: false,
      reason: "tooMuch",
    });
    expect((await refund(order.amountPaise - part)).ok).toBe(true);
    after = await state(order.id);
    expect(after.status).toBe("refunded");
    expect(after.refundedPaise).toBe(order.amountPaise);
    expect(await refund(100)).toEqual({ ok: false, reason: "notRefundable" });
  });

  it("lets only one of two refunds clicked at the same moment through", async () => {
    const order = await paidOrder("practice");
    const by = await admin();
    const sixty = Math.floor(order.amountPaise * 0.6);
    const results = await Promise.all(
      [1, 2].map(() =>
        refundOrder({
          orderId: order.id,
          amountPaise: sixty,
          reason: "Double click",
          method: null,
          reference: null,
          actor: by,
        }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await state(order.id)).refundedPaise).toBe(sixty);
  });

  it("is counted in the admin's totals and shown to the student", async () => {
    const order = await paidOrder("practice");
    const by = await admin();
    await refundOrder({
      orderId: order.id,
      amountPaise: 100_000,
      reason: "Part",
      method: null,
      reference: null,
      actor: by,
    });
    const view = await listPaymentsForAdmin({
      ...EMPTY_PAYMENT_FILTERS,
      q: order.code,
    });
    expect(view.collectedPaise).toBe(order.amountPaise - 100_000);
    expect(view.refundedPaise).toBe(100_000);
    // Partly refunded is still a sale.
    expect(view.paidCount).toBe(1);

    const [lead] = await listOrdersForLead(order.leadCode);
    expect(lead?.refunds).toHaveLength(1);
    const mine = await getStudentOrder(order.code, order.userId);
    expect(mine?.refunds).toEqual([
      { amountPaise: 100_000, done: true, at: expect.any(Date) },
    ]);
  });
});

describe("refunding an offline payment", () => {
  it("records how the money was given back", async () => {
    const order = await paidOrder("offline");
    const by = await admin();
    const result = await refundOrder({
      orderId: order.id,
      amountPaise: 50_000,
      reason: "Overpaid",
      method: "bank_transfer",
      reference: "UTR998877",
      actor: by,
    });
    expect(result.ok).toBe(true);
    const after = await state(order.id);
    expect(after.refunds[0]).toMatchObject({
      status: "processed",
      method: "bank_transfer",
      gatewayRefundId: null,
    });
    expect(
      await db.refund.findFirstOrThrow({
        where: { orderId: order.id },
        select: { reference: true, recordedById: true },
      }),
    ).toEqual({ reference: "UTR998877", recordedById: by.id });
  });
});

describe("refunding a Razorpay payment", () => {
  function refundWith(answer: () => Promise<{ id: string; status: string }>) {
    return vi.fn(
      async (
        _keys: unknown,
        refund: { paymentId: string; amountPaise: number },
      ) => ({
        ...(await answer()),
        paymentId: refund.paymentId,
        amount: refund.amountPaise,
      }),
    );
  }

  it("asks Razorpay, waits for it, and is confirmed by the webhook", async () => {
    const order = await paidOrder("razorpay");
    const by = await admin();
    const rzp = refundWith(async () => ({
      id: `rfnd_ok${unique()}`,
      status: "pending",
    }));
    const result = await refundOrder({
      orderId: order.id,
      amountPaise: order.amountPaise,
      reason: "Changed their mind",
      method: null,
      reference: null,
      actor: by,
      keys: KEYS,
      refundWithRazorpay: rzp,
    });
    expect(result).toMatchObject({ ok: true, status: "pending" });
    expect(rzp).toHaveBeenCalledWith(
      KEYS,
      expect.objectContaining({
        paymentId: order.paymentId,
        amountPaise: order.amountPaise,
        orderCode: order.code,
      }),
    );
    let after = await state(order.id);
    expect(after.status).toBe("refunded");
    expect(after.subscription?.status).toBe("cancelled");
    const refund = after.refunds[0]!;
    expect(refund.status).toBe("pending");

    const outcome = await settleGatewayRefund({
      refund: {
        id: refund.gatewayRefundId!,
        paymentId: order.paymentId,
        amount: order.amountPaise,
        status: "processed",
        receipt: refund.id,
      },
      actor: { id: null, name: "Razorpay", role: null },
    });
    expect(outcome).toEqual({ outcome: "processed", refundId: refund.id });
    after = await state(order.id);
    expect(after.refunds[0]?.status).toBe("processed");
  });

  it("changes nothing when Razorpay refuses at once", async () => {
    const order = await paidOrder("razorpay");
    const by = await admin();
    const result = await refundOrder({
      orderId: order.id,
      amountPaise: order.amountPaise,
      reason: "Refused",
      method: null,
      reference: null,
      actor: by,
      keys: KEYS,
      refundWithRazorpay: refundWith(async () => {
        throw new Error("The payment is too old to refund");
      }),
    });
    expect(result).toEqual({
      ok: false,
      reason: "gatewayRefused",
      message: "The payment is too old to refund",
    });
    const after = await state(order.id);
    expect(after.status).toBe("paid");
    expect(after.refundedPaise).toBe(0);
    expect(after.subscription?.status).toBe("active");
    expect(after.refunds[0]).toMatchObject({ status: "failed" });
  });

  it("can't refund online without the Razorpay keys", async () => {
    const order = await paidOrder("razorpay");
    expect(
      await refundOrder({
        orderId: order.id,
        amountPaise: 100,
        reason: "No keys",
        method: null,
        reference: null,
        actor: await admin(),
        keys: null,
      }),
    ).toEqual({ ok: false, reason: "gatewayUnavailable" });
  });

  it("gives the money back to the order when the refund fails later", async () => {
    const order = await paidOrder("razorpay");
    const rfnd = `rfnd_late${unique()}`;
    await refundOrder({
      orderId: order.id,
      amountPaise: 100_000,
      reason: "Fails later",
      method: null,
      reference: null,
      actor: await admin(),
      keys: KEYS,
      refundWithRazorpay: refundWith(async () => ({
        id: rfnd,
        status: "pending",
      })),
    });
    expect((await state(order.id)).status).toBe("partially_refunded");

    const rawBody = JSON.stringify({
      event: "refund.failed",
      payload: {
        refund: {
          entity: {
            id: rfnd,
            payment_id: order.paymentId,
            amount: 100_000,
            status: "failed",
          },
        },
      },
    });
    const outcome = await handleRazorpayWebhook({
      rawBody,
      signature: createHmac("sha256", SECRET).update(rawBody).digest("hex"),
      eventIdHeader: `evt_refundtest_${unique()}`,
      keys: KEYS,
      webhookSecret: SECRET,
    });
    expect(outcome).toEqual({ status: 200, message: "failed" });
    const after = await state(order.id);
    expect(after.status).toBe("paid");
    expect(after.refundedPaise).toBe(0);
    expect(after.refunds[0]?.status).toBe("failed");
  });

  it("records a refund made in the Razorpay dashboard", async () => {
    const order = await paidOrder("razorpay");
    const rawBody = JSON.stringify({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: `rfnd_dash${unique()}`,
            payment_id: order.paymentId,
            amount: 50_000,
            status: "processed",
          },
        },
      },
    });
    const send = (eventId: string) =>
      handleRazorpayWebhook({
        rawBody,
        signature: createHmac("sha256", SECRET).update(rawBody).digest("hex"),
        eventIdHeader: eventId,
        keys: KEYS,
        webhookSecret: SECRET,
      });
    expect(await send(`evt_refundtest_${unique()}`)).toEqual({
      status: 200,
      message: "recorded",
    });
    // The same refund reported again (a new event id): already known.
    expect(await send(`evt_refundtest_${unique()}`)).toEqual({
      status: 200,
      message: "processed",
    });
    const after = await state(order.id);
    expect(after.status).toBe("partially_refunded");
    expect(after.refundedPaise).toBe(50_000);
    expect(after.refunds).toHaveLength(1);
    expect(after.refunds[0]).toMatchObject({
      status: "processed",
      method: "razorpay",
    });
  });
});

describe("the database's own rules", () => {
  it("refuses a refunded total above the amount, or a zero refund", async () => {
    const order = await paidOrder("practice");
    await expect(
      db.order.update({
        where: { id: order.id },
        data: { refundedPaise: order.amountPaise + 1 },
      }),
    ).rejects.toThrow();
    await expect(
      db.refund.create({
        data: {
          orderId: order.id,
          amountPaise: 0,
          status: "pending",
          method: "practice",
          reason: "Zero",
        },
      }),
    ).rejects.toThrow();
  });
});
