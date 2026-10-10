import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { siteConfig } from "@/config/site";
import { can, isStaff, type Role } from "@/lib/auth/permissions";
import { formatPhone } from "@/lib/contact";
import { parseContactDetails } from "@/lib/content/site-settings-schema";
import { db } from "@/lib/db";

import type { InvoiceDocument } from "./invoice-pdf";
import {
  financialYear,
  invoiceNumber,
  readBusiness,
  splitGst,
} from "./invoice-rules";
import { isOfflineMethod, OFFLINE_METHOD_LABELS } from "./offline";
import { MONEY_STATUSES } from "./refund-rules";
import { readPlanSnapshot } from "./rules";

/**
 * Receipts and tax invoices (PAY-05, ADM-03). Each paid order gets one
 * document, issued in the same transaction that records the payment, with
 * the next number of its financial year. What it says (the business, the
 * student, the GST split) is frozen when it is issued, so a later change in
 * Settings never rewrites a document already given out.
 */

type Tx = Prisma.TransactionClient;

export type InvoiceSeller = {
  name: string;
  address: string;
  state: string;
  gstin: string;
  sac: string;
  email: string | null;
  phone: string | null;
};

export type InvoiceBuyer = {
  name: string;
  phone: string | null;
  email: string | null;
};

/** The next number in a financial year, taken under a row lock. */
async function nextSerial(tx: Tx, year: string): Promise<number> {
  const [row] = await tx.$queryRaw<{ last_number: number }[]>`
    INSERT INTO "invoice_counters" ("financial_year", "last_number")
    VALUES (${year}, 1)
    ON CONFLICT ("financial_year")
    DO UPDATE SET "last_number" = "invoice_counters"."last_number" + 1
    RETURNING "last_number"`;
  if (!row) throw new Error("No invoice number");
  return row.last_number;
}

/** Issues the order's document if it has none. Call inside a transaction. */
export async function issueInvoice(tx: Tx, orderId: string): Promise<void> {
  const existing = await tx.invoice.findUnique({
    where: { orderId },
    select: { id: true },
  });
  if (existing) return;

  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      amountPaise: true,
      paidAt: true,
      planSnapshot: true,
      student: { select: { name: true, phone: true, email: true } },
      lead: { select: { name: true, phone: true, email: true } },
    },
  });
  if (!order.paidAt) return;

  const settings = await tx.siteSetting.findMany({
    where: { key: { in: ["business", "contact"] } },
    select: { key: true, value: true },
  });
  const business = readBusiness(
    settings.find((row) => row.key === "business")?.value,
  );
  const contact = parseContactDetails(
    settings.find((row) => row.key === "contact")?.value,
  );
  const taxInvoice = business.gstin !== "";
  const split = taxInvoice
    ? splitGst(order.amountPaise, business.gstRate)
    : { taxablePaise: order.amountPaise, cgstPaise: 0, sgstPaise: 0 };

  const year = financialYear(order.paidAt);
  const serial = await nextSerial(tx, year);
  const plan = readPlanSnapshot(order.planSnapshot);
  const seller: InvoiceSeller = {
    name: business.legalName || siteConfig.name,
    address: business.address || contact.address || "",
    state: business.state,
    gstin: business.gstin,
    sac: business.sac,
    email: contact.email,
    phone: formatPhone(contact.phone),
  };
  const buyer: InvoiceBuyer = {
    name:
      order.student.name && order.student.name !== "Student"
        ? order.student.name
        : order.lead.name,
    phone: formatPhone(order.student.phone ?? order.lead.phone),
    email: order.student.email ?? order.lead.email,
  };

  await tx.invoice.create({
    data: {
      orderId,
      number: invoiceNumber(business.invoicePrefix, year, serial),
      financialYear: year,
      kind: taxInvoice ? "tax_invoice" : "receipt",
      issuedAt: order.paidAt,
      description: `${plan?.name ?? "Plan"}: admission guidance plan`,
      seller: seller as unknown as Prisma.InputJsonValue,
      buyer: buyer as unknown as Prisma.InputJsonValue,
      amountPaise: order.amountPaise,
      gstRate: taxInvoice ? business.gstRate : 0,
      ...split,
    },
  });
}

const METHOD_NAMES: Record<string, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  emi: "EMI",
};

function paidBy(gateway: string, method: string | null): string | null {
  if (gateway === "offline") {
    return method && isOfflineMethod(method)
      ? OFFLINE_METHOD_LABELS[method]
      : "Offline";
  }
  if (gateway === "practice") return "Practice payment (no money moved)";
  return method ? (METHOD_NAMES[method] ?? method) : null;
}

/**
 * The document for one order, for the student who paid or for an admin who
 * can see payments; anyone else gets null. An order paid before documents
 * existed gets one now.
 */
export async function getInvoiceDocument(
  orderCode: string,
  viewer: { id: string; role: Role },
): Promise<InvoiceDocument | null> {
  const staff = isStaff(viewer.role) && can(viewer.role, "payments.read");
  const order = await db.order.findFirst({
    where: {
      code: orderCode,
      status: { in: [...MONEY_STATUSES] },
      ...(staff ? {} : { studentUserId: viewer.id }),
    },
    select: { id: true },
  });
  if (!order) return null;

  await db.$transaction((tx) => issueInvoice(tx, order.id));
  const row = await db.order.findUniqueOrThrow({
    where: { id: order.id },
    select: {
      code: true,
      gateway: true,
      invoice: true,
      payments: {
        where: { status: "captured" },
        take: 1,
        select: { gatewayPaymentId: true, method: true },
      },
      refunds: {
        where: { status: { not: "failed" } },
        orderBy: { createdAt: "asc" },
        select: {
          amountPaise: true,
          status: true,
          processedAt: true,
          createdAt: true,
        },
      },
    },
  });
  const invoice = row.invoice;
  if (!invoice) return null;
  const payment = row.payments[0];
  return {
    kind: invoice.kind === "tax_invoice" ? "tax_invoice" : "receipt",
    number: invoice.number,
    issuedAt: invoice.issuedAt,
    orderCode: row.code,
    // An offline payment's id is ours, not something the student can use.
    paymentId:
      row.gateway === "offline" ? null : (payment?.gatewayPaymentId ?? null),
    paidBy: paidBy(row.gateway, payment?.method ?? null),
    description: invoice.description,
    amountPaise: invoice.amountPaise,
    taxablePaise: invoice.taxablePaise,
    cgstPaise: invoice.cgstPaise,
    sgstPaise: invoice.sgstPaise,
    gstRate: invoice.gstRate,
    seller: invoice.seller as unknown as InvoiceSeller,
    buyer: invoice.buyer as unknown as InvoiceBuyer,
    refunds: row.refunds.map((refund) => ({
      amountPaise: refund.amountPaise,
      done: refund.status === "processed",
      at: refund.processedAt ?? refund.createdAt,
    })),
    siteUrl: siteConfig.url,
  };
}
