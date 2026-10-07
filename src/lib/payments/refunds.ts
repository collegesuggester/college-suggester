import "server-only";

import { randomUUID } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import type { AuditActor } from "@/lib/audit/record";
import { recordAudit } from "@/lib/audit/record";
import { db } from "@/lib/db";

import { razorpayKeys } from "./gateway";
import { OFFLINE_METHOD_LABELS, type OfflineMethod } from "./offline";
import {
  createRazorpayRefund,
  type RazorpayKeys,
  type RazorpayRefund,
} from "./razorpay";
import { refundRoute } from "./refund-rules";
import { paiseToRupees } from "./rules";

/**
 * Giving money back (ADM-03). The rules that protect it:
 *
 * - The amount is reserved on the order first, in one guarded UPDATE, so two
 *   admins clicking at once can never refund more than was paid (the
 *   database's CHECK is the last line).
 * - An online payment goes back through its gateway, to the account it came
 *   from. If Razorpay refuses, the reservation is released and nothing else
 *   changes.
 * - A refund that later fails (Razorpay's refund.failed webhook) releases
 *   its amount again, so totals stay true.
 * - A full refund ends the plan; a partial one leaves it for the admin.
 */

export type RefundResult =
  | { ok: true; refundId: string; status: "pending" | "processed" }
  | {
      ok: false;
      reason:
        "notRefundable" | "tooMuch" | "gatewayUnavailable" | "gatewayRefused";
      message?: string;
    };

const rupees = (paise: number) =>
  `₹${paiseToRupees(paise).toLocaleString("en-IN")}`;

type Tx = Prisma.TransactionClient;

/** Adds `amountPaise` to the order's refunded total, if it fits. */
async function reserve(
  tx: Tx,
  orderId: string,
  amountPaise: number,
): Promise<boolean> {
  const count = await tx.$executeRaw`
    UPDATE "orders"
    SET "refunded_paise" = "refunded_paise" + ${amountPaise},
        "status" = (CASE WHEN "refunded_paise" + ${amountPaise} >= "amount_paise"
                         THEN 'refunded' ELSE 'partially_refunded' END)::"order_status",
        "updated_at" = now()
    WHERE "id" = ${orderId}::uuid
      AND "status" IN ('paid', 'partially_refunded')
      AND "refunded_paise" + ${amountPaise} <= "amount_paise"`;
  return count === 1;
}

/** Takes a failed refund's amount off the order's refunded total again. */
async function release(tx: Tx, orderId: string, amountPaise: number) {
  await tx.$executeRaw`
    UPDATE "orders"
    SET "refunded_paise" = "refunded_paise" - ${amountPaise},
        "status" = (CASE WHEN "refunded_paise" - ${amountPaise} <= 0
                         THEN 'paid' ELSE 'partially_refunded' END)::"order_status",
        "updated_at" = now()
    WHERE "id" = ${orderId}::uuid
      AND "status" IN ('partially_refunded', 'refunded')
      AND "refunded_paise" >= ${amountPaise}`;
}

const orderSelect = {
  id: true,
  code: true,
  gateway: true,
  status: true,
  amountPaise: true,
  refundedPaise: true,
  payments: {
    where: { status: "captured" },
    take: 1,
    select: { gatewayPaymentId: true },
  },
  lead: { select: { id: true, code: true } },
  subscription: { select: { id: true, status: true } },
} satisfies Prisma.OrderSelect;

/**
 * After the money is on its way: the refund's final state, the plan ended if
 * nothing is left, a line in the lead's history and the activity log.
 */
async function finish(
  tx: Tx,
  input: {
    refundId: string;
    orderId: string;
    status: "pending" | "processed";
    gatewayRefundId: string | null;
    note: string;
    actor: AuditActor;
    changes: Record<string, unknown>;
  },
) {
  await tx.refund.update({
    where: { id: input.refundId },
    data: {
      status: input.status,
      gatewayRefundId: input.gatewayRefundId,
      processedAt: input.status === "processed" ? new Date() : null,
    },
  });
  const order = await tx.order.findUniqueOrThrow({
    where: { id: input.orderId },
    select: orderSelect,
  });
  let note = input.note;
  if (order.status === "refunded" && order.subscription?.status === "active") {
    await tx.subscription.update({
      where: { id: order.subscription.id },
      data: { status: "cancelled" },
    });
    note += " Plan ended.";
  }
  await tx.leadActivity.create({
    data: {
      leadId: order.lead.id,
      actorUserId: input.actor.id,
      type: "remark",
      note,
    },
  });
  await recordAudit(tx, input.actor, {
    action: "payment.refund",
    entityType: "order",
    entityId: order.id,
    entityLabel: order.code,
    parentId: order.lead.id,
    summary: `${order.lead.code}: ${note}`,
    changes: input.changes,
  });
}

export async function refundOrder(input: {
  orderId: string;
  amountPaise: number;
  reason: string;
  /** How an offline payment was returned; ignored for online ones. */
  method: OfflineMethod | null;
  reference: string | null;
  actor: AuditActor & { id: string };
  /** For tests; otherwise the configured Razorpay keys. */
  keys?: RazorpayKeys | null;
  refundWithRazorpay?: typeof createRazorpayRefund;
}): Promise<RefundResult> {
  const order = await db.order.findUnique({
    where: { id: input.orderId },
    select: orderSelect,
  });
  if (!order) return { ok: false, reason: "notRefundable" };

  const route = refundRoute(order.gateway);
  const paymentId = order.payments[0]?.gatewayPaymentId ?? null;
  const keys =
    order.gateway === "razorpay"
      ? input.keys === undefined
        ? razorpayKeys()
        : input.keys
      : null;
  if (order.gateway === "razorpay" && (!keys || !paymentId)) {
    return { ok: false, reason: "gatewayUnavailable" };
  }
  if (route === "offline" && !input.method) {
    return { ok: false, reason: "notRefundable" };
  }

  const method =
    route === "offline" ? (input.method as OfflineMethod) : order.gateway;
  const refundId = await db.$transaction(async (tx) => {
    if (!(await reserve(tx, order.id, input.amountPaise))) return null;
    const refund = await tx.refund.create({
      data: {
        orderId: order.id,
        amountPaise: input.amountPaise,
        status: "pending",
        method,
        reason: input.reason,
        reference: input.reference,
        recordedById: input.actor.id,
      },
      select: { id: true },
    });
    return refund.id;
  });
  if (!refundId) {
    const now = await db.order.findUnique({
      where: { id: order.id },
      select: { status: true },
    });
    return {
      ok: false,
      reason:
        now?.status === "paid" || now?.status === "partially_refunded"
          ? "tooMuch"
          : "notRefundable",
    };
  }

  let gatewayRefund: RazorpayRefund | null = null;
  if (order.gateway === "razorpay" && keys && paymentId) {
    try {
      gatewayRefund = await (input.refundWithRazorpay ?? createRazorpayRefund)(
        keys,
        {
          paymentId,
          amountPaise: input.amountPaise,
          receipt: refundId,
          orderCode: order.code,
        },
      );
    } catch (error) {
      const message = String(error instanceof Error ? error.message : error)
        .replace(/^RazorpayError: /, "")
        .slice(0, 200);
      await failRefund({
        refundId,
        failedReason: `Razorpay refused: ${message}`,
        actor: input.actor,
      });
      return { ok: false, reason: "gatewayRefused", message };
    }
  }

  const status =
    gatewayRefund && gatewayRefund.status !== "processed"
      ? "pending"
      : "processed";
  const how =
    route === "offline"
      ? `by ${OFFLINE_METHOD_LABELS[input.method as OfflineMethod].toLowerCase()}${input.reference ? ` (${input.reference})` : ""}`
      : order.gateway === "razorpay"
        ? "through Razorpay"
        : "(practice gateway, no money moved)";
  await db.$transaction((tx) =>
    finish(tx, {
      refundId,
      orderId: order.id,
      status,
      gatewayRefundId:
        gatewayRefund?.id ??
        (order.gateway === "practice" ? `practice_rfnd_${randomUUID()}` : null),
      note: `Refunded ${rupees(input.amountPaise)} of ${order.code} ${how}: ${input.reason}.`,
      actor: input.actor,
      changes: {
        amountPaise: input.amountPaise,
        method,
        reason: input.reason,
      },
    }),
  );
  return { ok: true, refundId, status };
}

/**
 * A refund the gateway refused, at once or later: its amount counts as kept
 * again, and the lead's history says so. Safe to call twice.
 */
export async function failRefund(input: {
  refundId: string;
  failedReason: string;
  actor: AuditActor;
}): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const claimed = await tx.refund.updateMany({
      where: { id: input.refundId, status: "pending" },
      data: {
        status: "failed",
        failedReason: input.failedReason.slice(0, 300),
      },
    });
    if (claimed.count === 0) return false;
    const refund = await tx.refund.findUniqueOrThrow({
      where: { id: input.refundId },
      select: {
        amountPaise: true,
        order: {
          select: {
            id: true,
            code: true,
            lead: { select: { id: true, code: true } },
          },
        },
      },
    });
    await release(tx, refund.order.id, refund.amountPaise);
    const note = `Refund of ${rupees(refund.amountPaise)} for ${refund.order.code} failed: ${input.failedReason}. The money is still with us; check the plan's status.`;
    await tx.leadActivity.create({
      data: {
        leadId: refund.order.lead.id,
        actorUserId: input.actor.id,
        type: "remark",
        note,
      },
    });
    await recordAudit(tx, input.actor, {
      action: "payment.refund_failed",
      entityType: "order",
      entityId: refund.order.id,
      entityLabel: refund.order.code,
      parentId: refund.order.lead.id,
      summary: `${refund.order.lead.code}: ${note}`,
      changes: { amountPaise: refund.amountPaise, reason: input.failedReason },
    });
    return true;
  });
}

/** Razorpay confirmed the money has gone back. Safe to call twice. */
export async function markRefundProcessed(refundId: string): Promise<void> {
  await db.refund.updateMany({
    where: { id: refundId, status: "pending" },
    data: { status: "processed", processedAt: new Date() },
  });
}

export type GatewayRefundOutcome = {
  outcome: "processed" | "failed" | "recorded" | "known" | "unknown";
  /** Our refund, when there is one. */
  refundId: string | null;
};

/**
 * A refund event from Razorpay's webhook (refund.created, refund.processed,
 * refund.failed). Our own refunds are found by Razorpay's id, or by the
 * receipt we gave it (the webhook can arrive before our call returns). One
 * made in the Razorpay dashboard is recorded here, so our totals match.
 */
export async function settleGatewayRefund(input: {
  refund: RazorpayRefund & { receipt: string | null; failedReason?: string };
  actor: AuditActor;
}): Promise<GatewayRefundOutcome> {
  const { refund } = input;
  const ours =
    (await db.refund.findUnique({
      where: { gatewayRefundId: refund.id },
      select: { id: true, gatewayRefundId: true },
    })) ??
    (refund.receipt &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      refund.receipt,
    )
      ? await db.refund.findFirst({
          where: { id: refund.receipt, method: "razorpay" },
          select: { id: true, gatewayRefundId: true },
        })
      : null);

  if (ours) {
    if (!ours.gatewayRefundId) {
      await db.refund.updateMany({
        where: { id: ours.id, gatewayRefundId: null },
        data: { gatewayRefundId: refund.id },
      });
    }
    if (refund.status === "processed") {
      await markRefundProcessed(ours.id);
      return { outcome: "processed", refundId: ours.id };
    }
    if (refund.status === "failed") {
      const changed = await failRefund({
        refundId: ours.id,
        failedReason:
          input.refund.failedReason ?? "Razorpay could not refund it",
        actor: input.actor,
      });
      return { outcome: changed ? "failed" : "known", refundId: ours.id };
    }
    return { outcome: "known", refundId: ours.id };
  }

  // Made in the Razorpay dashboard: record it against its payment's order.
  const unknown = { outcome: "unknown", refundId: null } as const;
  if (refund.status === "failed") return unknown;
  const payment = await db.payment.findUnique({
    where: { gatewayPaymentId: refund.paymentId },
    select: { orderId: true, status: true },
  });
  if (!payment || payment.status !== "captured") return unknown;

  const recorded = await db.$transaction(async (tx) => {
    if (!(await reserve(tx, payment.orderId, refund.amount))) return null;
    const row = await tx.refund.create({
      data: {
        orderId: payment.orderId,
        amountPaise: refund.amount,
        status: "pending",
        method: "razorpay",
        gatewayRefundId: refund.id,
        reason: "Made in the Razorpay dashboard",
      },
      select: { id: true },
    });
    await finish(tx, {
      refundId: row.id,
      orderId: payment.orderId,
      status: refund.status === "processed" ? "processed" : "pending",
      gatewayRefundId: refund.id,
      note: `Refunded ${rupees(refund.amount)} in the Razorpay dashboard (${refund.id}).`,
      actor: input.actor,
      changes: { amountPaise: refund.amount, gatewayRefundId: refund.id },
    });
    return row.id;
  });
  return recorded ? { outcome: "recorded", refundId: recorded } : unknown;
}
