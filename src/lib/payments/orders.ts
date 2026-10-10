import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { AuditActor } from "@/lib/audit/record";
import { recordAudit } from "@/lib/audit/record";
import { db } from "@/lib/db";

import type { PaymentGateway } from "./gateway";
import { issueInvoice } from "./invoices";
import {
  leadStatusAfterPayment,
  paiseToRupees,
  planSnapshot,
  readPlanSnapshot,
  type PlanSnapshot,
} from "./rules";

/**
 * Orders and payments (PAY-01…04). The rules that protect the money:
 *
 * - The price comes from the plan in the database when the order is made,
 *   never from the browser, and is frozen in the order with the plan's name
 *   and features.
 * - An order is marked paid once. The gateway may report the same payment
 *   twice (the browser and the webhook both do); the second report finds the
 *   payment already recorded and changes nothing.
 * - A payment for a different amount than the order is never accepted.
 */

/** Makes an order for a live plan, registered with the gateway. */
export async function createPlanOrder(input: {
  studentUserId: string;
  leadId: string;
  planSlug: string;
  locale: string;
  gateway: PaymentGateway;
  /** The partner whose payment link was used, if it counts (partner-credit.ts). */
  creditedPartnerId?: string | null;
}): Promise<
  { ok: true; code: string } | { ok: false; reason: "noPlan" | "gatewayError" }
> {
  const plan = await db.plan.findFirst({
    where: { slug: input.planSlug, visibility: "live" },
    select: {
      id: true,
      slug: true,
      tier: true,
      pricePaise: true,
      includesDedicatedMentor: true,
      translations: {
        where: { locale: { in: [input.locale, "en"] } },
        select: { locale: true, name: true, features: true },
      },
    },
  });
  const text =
    plan?.translations.find((row) => row.locale === input.locale) ??
    plan?.translations.find((row) => row.locale === "en");
  if (!plan || !text || plan.pricePaise <= 0) {
    return { ok: false, reason: "noPlan" };
  }

  const snapshot = planSnapshot(
    {
      slug: plan.slug,
      tier: plan.tier,
      name: text.name,
      features: text.features,
      pricePaise: plan.pricePaise,
      includesDedicatedMentor: plan.includesDedicatedMentor,
    },
    text.locale,
  );

  const order = await db.order.create({
    data: {
      studentUserId: input.studentUserId,
      leadId: input.leadId,
      planId: plan.id,
      planSnapshot: snapshot as unknown as Prisma.InputJsonValue,
      amountPaise: plan.pricePaise,
      gateway: input.gateway.name,
      creditedPartnerId: input.creditedPartnerId ?? null,
    },
    select: { id: true, code: true },
  });

  try {
    const registered = await input.gateway.createOrder({
      code: order.code,
      amountPaise: plan.pricePaise,
    });
    await db.order.update({
      where: { id: order.id },
      data: { gatewayOrderId: registered.gatewayOrderId },
    });
  } catch (error) {
    // The gateway is down or refused (wrong keys): this order can never be
    // paid, so it is closed, and the student is asked to try again.
    console.error("Registering an order with the gateway failed.", error);
    await db.order.update({
      where: { id: order.id },
      data: {
        status: "cancelled",
        failedReason: `Gateway refused the order: ${String(error).slice(0, 200)}`,
      },
    });
    return { ok: false, reason: "gatewayError" };
  }

  return { ok: true, code: order.code };
}

export type PaidResult =
  | { status: "paid"; code: string }
  | { status: "alreadyPaid"; code: string }
  | { status: "amountMismatch" }
  | { status: "notPayable" };

/**
 * Records a successful payment: the payment, the order as paid, the
 * student's subscription, its receipt or invoice, the lead moved to "Paid"
 * with a line in its history, and the activity log — all or nothing.
 */
export async function markOrderPaid(input: {
  orderId: string;
  gatewayPaymentId: string;
  method: string | null;
  amountPaise: number;
  raw?: Prisma.InputJsonValue;
  actor: AuditActor;
  /** When the money really came in (an offline payment typed in later). */
  paidAt?: Date;
}): Promise<PaidResult> {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      select: {
        id: true,
        code: true,
        status: true,
        amountPaise: true,
        gateway: true,
        studentUserId: true,
        planId: true,
        planSnapshot: true,
        lead: {
          select: {
            id: true,
            code: true,
            status: true,
            assignedPartnerId: true,
          },
        },
      },
    });
    if (!order) return { status: "notPayable" } as const;

    // Reported again: the first report did the work.
    const known = await tx.payment.findUnique({
      where: { gatewayPaymentId: input.gatewayPaymentId },
      select: { orderId: true, status: true },
    });
    if (known?.orderId === order.id && known.status === "captured") {
      return { status: "alreadyPaid", code: order.code } as const;
    }
    if (order.status === "paid") {
      return { status: "alreadyPaid", code: order.code } as const;
    }
    if (order.status !== "created") return { status: "notPayable" } as const;
    if (input.amountPaise !== order.amountPaise) {
      return { status: "amountMismatch" } as const;
    }

    // Only one request can move the order from "created" to "paid".
    const now = input.paidAt ?? new Date();
    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: "created" },
      data: { status: "paid", paidAt: now },
    });
    if (claimed.count === 0) {
      return { status: "alreadyPaid", code: order.code } as const;
    }

    await tx.payment.create({
      data: {
        orderId: order.id,
        gateway: order.gateway,
        gatewayPaymentId: input.gatewayPaymentId,
        method: input.method,
        amountPaise: input.amountPaise,
        status: "captured",
        raw: input.raw,
      },
    });

    await tx.subscription.create({
      data: {
        studentUserId: order.studentUserId,
        orderId: order.id,
        planId: order.planId,
        mentorPartnerId: order.lead.assignedPartnerId,
        startedAt: now,
      },
    });

    await issueInvoice(tx, order.id);

    const plan = readPlanSnapshot(order.planSnapshot);
    const planName = plan?.name ?? "a plan";
    const nextStatus = leadStatusAfterPayment(order.lead.status);
    if (nextStatus !== order.lead.status) {
      await tx.lead.update({
        where: { id: order.lead.id },
        data: { status: nextStatus },
      });
      await tx.leadActivity.create({
        data: {
          leadId: order.lead.id,
          actorUserId: order.studentUserId,
          type: "status_change",
          fromStatus: order.lead.status,
          toStatus: nextStatus,
          note: `Paid for ${planName} online (${order.code})`,
        },
      });
    } else {
      await tx.leadActivity.create({
        data: {
          leadId: order.lead.id,
          actorUserId: order.studentUserId,
          type: "remark",
          note: `Paid for ${planName} online (${order.code})`,
        },
      });
    }

    await recordAudit(tx, input.actor, {
      action: "payment.received",
      entityType: "order",
      entityId: order.id,
      entityLabel: order.code,
      parentId: order.lead.id,
      summary: `${order.code}: ₹${paiseToRupees(order.amountPaise).toLocaleString("en-IN")} received for ${planName} (lead ${order.lead.code}).`,
      changes: {
        gateway: order.gateway,
        method: input.method,
        amountPaise: input.amountPaise,
      },
    });

    return { status: "paid", code: order.code } as const;
  });
}

/**
 * Records a declined payment. The order stays open, so the student can
 * simply try again (as with Razorpay, one order allows several attempts).
 */
export async function recordFailedPayment(input: {
  orderId: string;
  gatewayPaymentId: string;
  method: string | null;
  amountPaise: number;
  reason: string;
  raw?: Prisma.InputJsonValue;
}): Promise<void> {
  await db.$transaction(async (tx) => {
    const known = await tx.payment.findUnique({
      where: { gatewayPaymentId: input.gatewayPaymentId },
      select: { id: true },
    });
    if (known) return;
    await tx.payment.create({
      data: {
        orderId: input.orderId,
        gateway: (
          await tx.order.findUniqueOrThrow({
            where: { id: input.orderId },
            select: { gateway: true },
          })
        ).gateway,
        gatewayPaymentId: input.gatewayPaymentId,
        method: input.method,
        amountPaise: input.amountPaise,
        status: "failed",
        raw: input.raw,
      },
    });
    await tx.order.update({
      where: { id: input.orderId },
      data: { failedReason: input.reason.slice(0, 300) },
    });
  });
}

export type StudentOrder = {
  id: string;
  code: string;
  status: string;
  amountPaise: number;
  gateway: string;
  /** The gateway's id for it, e.g. Razorpay's "order_…". */
  gatewayOrderId: string | null;
  createdAt: Date;
  paidAt: Date | null;
  plan: PlanSnapshot | null;
  /** The last attempt was declined (and nothing has succeeded since). */
  lastAttemptFailed: boolean;
  mentor: { name: string; phone: string | null } | null;
  /** Money given back or on its way, oldest first (failed ones left out). */
  refunds: { amountPaise: number; done: boolean; at: Date }[];
};

/**
 * One order, for the student who made it — and nobody else: someone who
 * guesses another order's code gets nothing back.
 */
export async function getStudentOrder(
  code: string,
  studentUserId: string,
): Promise<StudentOrder | null> {
  const order = await db.order.findFirst({
    where: { code, studentUserId },
    select: {
      id: true,
      code: true,
      status: true,
      amountPaise: true,
      gateway: true,
      gatewayOrderId: true,
      createdAt: true,
      paidAt: true,
      planSnapshot: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true },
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
      lead: {
        select: {
          assignedPartner: {
            select: {
              name: true,
              status: true,
              partnerApplication: { select: { phone: true } },
            },
          },
        },
      },
    },
  });
  if (!order) return null;

  const partner = order.lead.assignedPartner;
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    amountPaise: order.amountPaise,
    gateway: order.gateway,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    gatewayOrderId: order.gatewayOrderId,
    plan: readPlanSnapshot(order.planSnapshot),
    lastAttemptFailed:
      order.status === "created" && order.payments[0]?.status === "failed",
    refunds: order.refunds.map((refund) => ({
      amountPaise: refund.amountPaise,
      done: refund.status === "processed",
      at: refund.processedAt ?? refund.createdAt,
    })),
    mentor:
      partner && partner.status === "active"
        ? {
            name: partner.name,
            phone: partner.partnerApplication?.phone ?? null,
          }
        : null,
  };
}
