import { createHmac } from "node:crypto";

import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Razorpay's webhook against a real database (PAY-04): signed the way
 * Razorpay signs it, with the app's database swapped for the test database.
 * Nothing here reaches Razorpay; the one call it would make (capturing an
 * authorised payment) is answered by a stand-in.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { createPlanOrder } = await import("@/lib/payments/orders");
const { handleRazorpayWebhook } =
  await import("@/lib/payments/razorpay-settle");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919002";
const SECRET = "whsec_db_test";
const KEYS = { keyId: "rzp_test_dbtest", keySecret: "key_secret_db_test" };

afterEach(async () => {
  vi.unstubAllGlobals();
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
  await db.webhookEvent.deleteMany({
    where: { eventId: { startsWith: "evt_dbtest_" } },
  });
});

let serial = 0;
function unique() {
  serial += 1;
  return `${String(Date.now()).slice(-5)}${serial}`;
}

/** A student with a Standard order registered as Razorpay's "order_…". */
async function razorpayOrder() {
  const tag = unique();
  const phone = `${PHONE_PREFIX}${tag.padStart(6, "0").slice(-6)}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name: "Webhook Test", phone },
    select: { id: true },
  });
  const lead = await db.lead.create({
    data: {
      name: "Webhook Test",
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
    },
    select: { id: true },
  });
  const rzpOrderId = `order_dbtest${tag}`;
  const made = await createPlanOrder({
    studentUserId: user.id,
    leadId: lead.id,
    planSlug: "standard",
    locale: "en",
    gateway: {
      name: "razorpay",
      createOrder: async () => ({ gatewayOrderId: rzpOrderId }),
    },
  });
  if (!made.ok) throw new Error("no order");
  return db.order.findUniqueOrThrow({
    where: { code: made.code },
    select: { id: true, code: true, amountPaise: true, gatewayOrderId: true },
  });
}

function event(
  type: string,
  payment: Record<string, unknown>,
): { rawBody: string; signature: string } {
  const rawBody = JSON.stringify({
    entity: "event",
    event: type,
    payload: { payment: { entity: { entity: "payment", ...payment } } },
  });
  return {
    rawBody,
    signature: createHmac("sha256", SECRET).update(rawBody).digest("hex"),
  };
}

function send(
  body: { rawBody: string; signature: string },
  eventId: string,
  overrides: Partial<Parameters<typeof handleRazorpayWebhook>[0]> = {},
) {
  return handleRazorpayWebhook({
    rawBody: body.rawBody,
    signature: body.signature,
    eventIdHeader: eventId,
    keys: KEYS,
    webhookSecret: SECRET,
    ...overrides,
  });
}

async function orderState(id: string) {
  return db.order.findUniqueOrThrow({
    where: { id },
    select: {
      status: true,
      payments: { select: { status: true, gatewayPaymentId: true } },
      subscription: { select: { status: true } },
      lead: { select: { status: true } },
    },
  });
}

describe("Razorpay's webhook", () => {
  it("marks the order paid when the payment is captured, once", async () => {
    const order = await razorpayOrder();
    const captured = event("payment.captured", {
      id: `pay_dbtest${unique()}`,
      order_id: order.gatewayOrderId,
      amount: order.amountPaise,
      currency: "INR",
      status: "captured",
      method: "upi",
    });

    expect(await send(captured, `evt_dbtest_${unique()}a`)).toEqual({
      status: 200,
      message: "paid",
    });
    const after = await orderState(order.id);
    expect(after.status).toBe("paid");
    expect(after.subscription?.status).toBe("active");
    expect(after.lead.status).toBe("subscription_purchased");

    // The same event again, and Razorpay's order.paid for the same payment.
    const eventId = `evt_dbtest_${unique()}b`;
    expect((await send(captured, eventId)).status).toBe(200);
    expect(await send(captured, eventId)).toEqual({
      status: 200,
      message: "Already handled.",
    });
    expect((await orderState(order.id)).payments).toHaveLength(1);
    expect(
      await db.auditLog.count({
        where: { action: "payment.received", entityId: order.id },
      }),
    ).toBe(1);
  });

  it("refuses a call that isn't signed with our secret, and stores nothing", async () => {
    const order = await razorpayOrder();
    const forged = event("payment.captured", {
      id: `pay_dbtest${unique()}`,
      order_id: order.gatewayOrderId,
      amount: order.amountPaise,
      currency: "INR",
      status: "captured",
    });
    const eventId = `evt_dbtest_${unique()}`;

    expect(
      (await send({ ...forged, signature: "0".repeat(64) }, eventId)).status,
    ).toBe(401);
    expect(
      (await send(forged, eventId, { webhookSecret: "someone_elses" })).status,
    ).toBe(401);
    expect((await orderState(order.id)).status).toBe("created");
    expect(await db.webhookEvent.count({ where: { eventId } })).toBe(0);
  });

  it("is switched off until the secret is set", async () => {
    const body = event("payment.captured", { id: "pay_x" });
    expect(
      (await send(body, `evt_dbtest_${unique()}`, { webhookSecret: "" }))
        .status,
    ).toBe(503);
  });

  it("never accepts a payment for a different amount", async () => {
    const order = await razorpayOrder();
    const eventId = `evt_dbtest_${unique()}`;
    await send(
      event("payment.captured", {
        id: `pay_dbtest${unique()}`,
        order_id: order.gatewayOrderId,
        amount: 100,
        currency: "INR",
        status: "captured",
      }),
      eventId,
    );

    expect((await orderState(order.id)).status).toBe("created");
    const stored = await db.webhookEvent.findUniqueOrThrow({
      where: { provider_eventId: { provider: "razorpay", eventId } },
      select: { error: true },
    });
    expect(stored.error).toMatch(/Amount/);
  });

  it("records a declined payment and keeps the order open", async () => {
    const order = await razorpayOrder();
    expect(
      await send(
        event("payment.failed", {
          id: `pay_dbtest${unique()}`,
          order_id: order.gatewayOrderId,
          amount: order.amountPaise,
          currency: "INR",
          status: "failed",
          method: "card",
          error_description: "Payment declined by the bank",
        }),
        `evt_dbtest_${unique()}`,
      ),
    ).toEqual({ status: 200, message: "failedRecorded" });

    const after = await orderState(order.id);
    expect(after.status).toBe("created");
    expect(after.payments).toEqual([
      expect.objectContaining({ status: "failed" }),
    ]);
  });

  it("captures a payment the bank only authorised, then marks it paid", async () => {
    const order = await razorpayOrder();
    const paymentId = `pay_dbtest${unique()}`;
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            id: paymentId,
            order_id: order.gatewayOrderId,
            amount: order.amountPaise,
            currency: "INR",
            status: "captured",
            method: "card",
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetcher);

    expect(
      await send(
        event("payment.authorized", {
          id: paymentId,
          order_id: order.gatewayOrderId,
          amount: order.amountPaise,
          currency: "INR",
          status: "authorized",
          method: "card",
        }),
        `evt_dbtest_${unique()}`,
      ),
    ).toEqual({ status: 200, message: "paid" });
    expect(fetcher).toHaveBeenCalledOnce();
    expect((fetcher.mock.calls[0] as unknown as [string])[0]).toBe(
      `https://api.razorpay.com/v1/payments/${paymentId}/capture`,
    );
    expect((await orderState(order.id)).status).toBe("paid");
  });

  it("ignores events it has nothing to do with", async () => {
    const eventId = `evt_dbtest_${unique()}`;
    expect(
      await send(
        event("refund.created", { id: "pay_whatever", amount: 1 }),
        eventId,
      ),
    ).toEqual({ status: 200, message: "Ignored." });
    expect(
      (
        await db.webhookEvent.findUniqueOrThrow({
          where: { provider_eventId: { provider: "razorpay", eventId } },
          select: { status: true },
        })
      ).status,
    ).toBe("ignored");
  });

  it("ignores a payment for an order that isn't ours", async () => {
    expect(
      await send(
        event("payment.captured", {
          id: `pay_dbtest${unique()}`,
          order_id: "order_not_ours",
          amount: 500_000,
          currency: "INR",
          status: "captured",
        }),
        `evt_dbtest_${unique()}`,
      ),
    ).toEqual({ status: 200, message: "notPayable" });
  });
});
