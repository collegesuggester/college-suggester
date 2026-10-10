import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * Receipts and tax invoices against a real database (PAY-05): issued with
 * the payment, numbered in order, frozen, and only for the student who paid
 * or an admin. Also draws the PDF, with the real fonts.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { createPlanOrder, markOrderPaid } =
  await import("@/lib/payments/orders");
const { getInvoiceDocument } = await import("@/lib/payments/invoices");
const { renderInvoicePdf } = await import("@/lib/payments/invoice-pdf");

afterAll(() => db.$disconnect());

const PHONE_PREFIX = "919010";

afterEach(async () => {
  const users = await db.user.findMany({
    where: { phone: { startsWith: PHONE_PREFIX } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  const orders = { studentUserId: { in: ids } };
  await db.subscription.deleteMany({ where: { studentUserId: { in: ids } } });
  await db.payment.deleteMany({ where: { order: orders } });
  // Invoices go with their order.
  await db.order.deleteMany({ where: orders });
  await db.lead.deleteMany({ where: { phone: { startsWith: PHONE_PREFIX } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.siteSetting.deleteMany({ where: { key: "business" } });
});

let serial = 0;
function unique() {
  serial += 1;
  return `${String(Date.now()).slice(-4)}${String(serial).padStart(2, "0")}`;
}

async function student(name = "Invoice Test") {
  const phone = `${PHONE_PREFIX}${unique()}`;
  const consent = await db.consentText.findFirstOrThrow({
    where: { purpose: "lead_form", locale: "en", isCurrent: true },
    select: { id: true },
  });
  const user = await db.user.create({
    data: { role: "student", name, phone, email: `${phone}@example.test` },
    select: { id: true, role: true },
  });
  const lead = await db.lead.create({
    data: {
      name,
      phone,
      origin: "website_form",
      locale: "en",
      consentTextId: consent.id,
      consentAt: new Date(),
      studentUserId: user.id,
    },
    select: { id: true },
  });
  return { ...user, leadId: lead.id };
}

async function paidOrder(who: { id: string; leadId: string }, paidAt?: Date) {
  const made = await createPlanOrder({
    studentUserId: who.id,
    leadId: who.leadId,
    planSlug: "standard",
    locale: "en",
    gateway: {
      name: "practice",
      createOrder: async ({ code }) => ({ gatewayOrderId: `practice_${code}` }),
    },
  });
  if (!made.ok) throw new Error("no order");
  const order = await db.order.findUniqueOrThrow({
    where: { code: made.code },
    select: { id: true, code: true, amountPaise: true },
  });
  const result = await markOrderPaid({
    orderId: order.id,
    gatewayPaymentId: `practice_inv_${unique()}`,
    method: "upi",
    amountPaise: order.amountPaise,
    actor: { id: null, name: "Invoice test", role: null },
    paidAt,
  });
  expect(result.status).toBe("paid");
  return order;
}

function invoiceOf(orderId: string) {
  return db.invoice.findUniqueOrThrow({ where: { orderId } });
}

/** "CS/2627/000045" → 45 */
const serialOf = (number: string) => Number(number.split("/")[2]);

describe("issuing a document with the payment", () => {
  it("gives a numbered payment receipt while there is no GSTIN", async () => {
    const order = await paidOrder(await student());
    const invoice = await invoiceOf(order.id);
    expect(invoice).toMatchObject({
      kind: "receipt",
      amountPaise: order.amountPaise,
      taxablePaise: order.amountPaise,
      cgstPaise: 0,
      sgstPaise: 0,
      gstRate: 0,
    });
    expect(invoice.number).toMatch(/^CS\/\d{4}\/\d{6}$/);
    expect(invoice.buyer).toMatchObject({ name: "Invoice Test" });
    expect(invoice.seller).toMatchObject({ name: "College Suggester" });
  });

  it("numbers documents one after another, never twice", async () => {
    const who = await student();
    const orders = await Promise.all([1, 2, 3].map(() => paidOrder(who)));
    const numbers = (
      await Promise.all(orders.map((order) => invoiceOf(order.id)))
    ).map((invoice) => serialOf(invoice.number));
    expect(new Set(numbers).size).toBe(3);
    expect(Math.max(...numbers) - Math.min(...numbers)).toBeLessThanOrEqual(
      // Other test files pay for plans at the same time.
      50,
    );
  });

  it("dates it the day the money came in, in that financial year", async () => {
    const order = await paidOrder(
      await student(),
      new Date("2026-03-30T06:00:00Z"),
    );
    const invoice = await invoiceOf(order.id);
    expect(invoice.issuedAt).toEqual(new Date("2026-03-30T06:00:00Z"));
    expect(invoice.financialYear).toBe("2025-26");
    expect(invoice.number).toMatch(/^CS\/2526\//);
  });

  it("is a tax invoice with GST taken out once the GSTIN is set, and stays as issued", async () => {
    await db.siteSetting.create({
      data: {
        key: "business",
        value: {
          legalName: "Suggester Education Pvt Ltd",
          address: "Bhubaneswar",
          state: "Odisha",
          gstin: "21ABCDE1234F1Z5",
          sac: "999293",
          gstRate: 18,
          invoicePrefix: "SE",
        },
      },
    });
    const order = await paidOrder(await student());
    const invoice = await invoiceOf(order.id);
    expect(invoice.kind).toBe("tax_invoice");
    expect(invoice.number).toMatch(/^SE\//);
    expect(invoice.gstRate).toBe(18);
    expect(invoice.taxablePaise + invoice.cgstPaise + invoice.sgstPaise).toBe(
      order.amountPaise,
    );
    expect(invoice.seller).toMatchObject({
      name: "Suggester Education Pvt Ltd",
      gstin: "21ABCDE1234F1Z5",
    });

    // A change in Settings later never rewrites what was given out.
    await db.siteSetting.update({
      where: { key: "business" },
      data: { value: { legalName: "Someone Else" } },
    });
    expect((await invoiceOf(order.id)).seller).toMatchObject({
      name: "Suggester Education Pvt Ltd",
    });
  });

  it("refuses figures that don't add up", async () => {
    const order = await paidOrder(await student());
    await expect(
      db.invoice.update({
        where: { orderId: order.id },
        data: { cgstPaise: 100 },
      }),
    ).rejects.toThrow();
  });
});

describe("who can download it", () => {
  it("the student who paid and an admin; nobody else", async () => {
    const payer = await student("Payer Student");
    const order = await paidOrder(payer);
    const other = await student("Other Student");

    const mine = await getInvoiceDocument(order.code, payer);
    expect(mine).toMatchObject({
      kind: "receipt",
      orderCode: order.code,
      paidBy: "Practice payment (no money moved)",
      buyer: { name: "Payer Student" },
    });
    expect(await getInvoiceDocument(order.code, other)).toBeNull();
    expect(
      await getInvoiceDocument(order.code, {
        id: payer.id,
        role: "admin",
      }),
    ).not.toBeNull();
    // An editor can't see payments.
    expect(
      await getInvoiceDocument(order.code, {
        id: other.id,
        role: "content_editor",
      }),
    ).toBeNull();
  });

  it("has none for an order that isn't paid", async () => {
    const who = await student();
    const made = await createPlanOrder({
      studentUserId: who.id,
      leadId: who.leadId,
      planSlug: "standard",
      locale: "en",
      gateway: {
        name: "practice",
        createOrder: async ({ code }) => ({
          gatewayOrderId: `practice_${code}`,
        }),
      },
    });
    if (!made.ok) throw new Error("no order");
    expect(await getInvoiceDocument(made.code, who)).toBeNull();
  });

  it("draws a PDF", async () => {
    const payer = await student("प्रिया नायक");
    const order = await paidOrder(payer);
    const doc = await getInvoiceDocument(order.code, payer);
    const pdf = await renderInvoicePdf(doc!);
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(5_000);
  });
});
