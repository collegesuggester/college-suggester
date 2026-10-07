import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { AuditActor } from "@/lib/audit/record";
import { db } from "@/lib/db";

import { markOrderPaid, type PaidResult, recordFailedPayment } from "./orders";
import { notifyOrderPaid, notifyRefund } from "./payment-notices";
import {
  captureRazorpayPayment,
  type RazorpayKeys,
  type RazorpayPayment,
  webhookSignatureValid,
} from "./razorpay";
import { settleGatewayRefund } from "./refunds";

/**
 * Settling a Razorpay payment (PAY-04). Two roads lead here and both are
 * safe to take, in any order, any number of times:
 *
 * - the student's browser, right after the payment window closes (signature
 *   checked by the caller, then the payment fetched from Razorpay);
 * - Razorpay's webhook, which arrives even if the student closed the browser.
 *
 * Either way the amount, the status and the method are Razorpay's own, never
 * the browser's, and markOrderPaid records the payment once.
 */

export type SettleResult =
  PaidResult | { status: "failedRecorded" } | { status: "pending" };

export async function settleRazorpayPayment(input: {
  keys: RazorpayKeys;
  payment: RazorpayPayment;
  actor: AuditActor;
}): Promise<SettleResult> {
  const { keys, actor } = input;
  let payment = input.payment;
  if (!payment.orderId) return { status: "notPayable" };

  const order = await db.order.findUnique({
    where: { gatewayOrderId: payment.orderId },
    select: { id: true, gateway: true },
  });
  if (!order || order.gateway !== "razorpay") return { status: "notPayable" };
  if (payment.currency !== "INR") return { status: "amountMismatch" };

  // The bank approved it but the money isn't taken yet: take it, so the
  // student is never charged without getting their plan.
  if (payment.status === "authorized") {
    payment = await captureRazorpayPayment(keys, payment);
  }

  if (payment.status === "captured") {
    const result = await markOrderPaid({
      orderId: order.id,
      gatewayPaymentId: payment.id,
      method: payment.method,
      amountPaise: payment.amount,
      raw: payment as unknown as Prisma.InputJsonValue,
      actor,
    });
    // Only the road that recorded it sends the receipt: never twice.
    if (result.status === "paid") await notifyOrderPaid(order.id);
    return result;
  }

  if (payment.status === "failed") {
    await recordFailedPayment({
      orderId: order.id,
      gatewayPaymentId: payment.id,
      method: payment.method,
      amountPaise: payment.amount,
      reason: payment.errorDescription ?? "Declined",
      raw: payment as unknown as Prisma.InputJsonValue,
    });
    return { status: "failedRecorded" };
  }

  // "created": the student hasn't finished; the webhook will tell us.
  return { status: "pending" };
}

const RAZORPAY: AuditActor = { id: null, name: "Razorpay", role: null };

type WebhookBody = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string | null;
        error_description?: string | null;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        status?: string;
        receipt?: string | null;
      };
    };
  };
};

const REFUND_EVENTS = ["refund.created", "refund.processed", "refund.failed"];

export type WebhookOutcome =
  | { status: 200 | 400 | 401 | 503; message: string }
  | { status: 500; message: string };

/**
 * One webhook call from Razorpay. Answers 2xx for anything handled or safely
 * ignored, so Razorpay stops retrying; 5xx only when we failed and want it
 * to try again later.
 */
export async function handleRazorpayWebhook(input: {
  rawBody: string;
  signature: string | null;
  eventIdHeader: string | null;
  keys: RazorpayKeys | null;
  webhookSecret: string;
}): Promise<WebhookOutcome> {
  if (!input.keys || !input.webhookSecret) {
    return { status: 503, message: "Razorpay is not set up." };
  }
  if (
    !webhookSignatureValid({
      rawBody: input.rawBody,
      signature: input.signature,
      webhookSecret: input.webhookSecret,
    })
  ) {
    return { status: 401, message: "Bad signature." };
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(input.rawBody) as WebhookBody;
  } catch {
    return { status: 400, message: "Not JSON." };
  }
  const eventType = (body.event ?? "unknown").slice(0, 60);
  const eventId = (input.eventIdHeader ?? "").slice(0, 100);
  if (!eventId) return { status: 400, message: "No event id." };

  // Once per event: a repeat finds the row already there.
  const existing = await db.webhookEvent.findUnique({
    where: { provider_eventId: { provider: "razorpay", eventId } },
    select: { status: true },
  });
  if (existing && existing.status !== "failed") {
    return { status: 200, message: "Already handled." };
  }
  const row = existing
    ? await db.webhookEvent.update({
        where: { provider_eventId: { provider: "razorpay", eventId } },
        data: { status: "received", error: null },
        select: { id: true },
      })
    : await db.webhookEvent.create({
        data: {
          provider: "razorpay",
          eventId,
          eventType,
          payload: body as Prisma.InputJsonValue,
        },
        select: { id: true },
      });

  if (REFUND_EVENTS.includes(eventType)) {
    return handleRefundEvent(row.id, eventType, body);
  }

  const entity = body.payload?.payment?.entity;
  const handled =
    eventType === "payment.captured" ||
    eventType === "payment.authorized" ||
    eventType === "payment.failed" ||
    eventType === "order.paid";
  if (
    !handled ||
    !entity?.id ||
    typeof entity.amount !== "number" ||
    !entity.currency ||
    !entity.status
  ) {
    await db.webhookEvent.update({
      where: { id: row.id },
      data: { status: "ignored", processedAt: new Date() },
    });
    return { status: 200, message: "Ignored." };
  }

  try {
    const result = await settleRazorpayPayment({
      keys: input.keys,
      payment: {
        id: entity.id,
        orderId: entity.order_id ?? null,
        amount: entity.amount,
        currency: entity.currency,
        status: entity.status,
        method: entity.method ?? null,
        errorDescription: entity.error_description ?? null,
      },
      actor: RAZORPAY,
    });
    await db.webhookEvent.update({
      where: { id: row.id },
      data: {
        status:
          result.status === "notPayable" || result.status === "pending"
            ? "ignored"
            : "processed",
        error:
          result.status === "amountMismatch"
            ? "Amount or currency differs from the order"
            : null,
        processedAt: new Date(),
      },
    });
    return { status: 200, message: result.status };
  } catch (error) {
    await db.webhookEvent.update({
      where: { id: row.id },
      data: { status: "failed", error: String(error).slice(0, 500) },
    });
    console.error("Razorpay webhook failed", eventId, error);
    return { status: 500, message: "Will retry." };
  }
}

/** refund.created / processed / failed: see settleGatewayRefund. */
async function handleRefundEvent(
  rowId: string,
  eventType: string,
  body: WebhookBody,
): Promise<WebhookOutcome> {
  const entity = body.payload?.refund?.entity;
  if (
    !entity?.id ||
    !entity.payment_id ||
    typeof entity.amount !== "number" ||
    !entity.status
  ) {
    await db.webhookEvent.update({
      where: { id: rowId },
      data: { status: "ignored", processedAt: new Date() },
    });
    return { status: 200, message: "Ignored." };
  }
  try {
    const result = await settleGatewayRefund({
      refund: {
        id: entity.id,
        paymentId: entity.payment_id,
        amount: entity.amount,
        // The event names what happened, even if the entity lags behind.
        status:
          eventType === "refund.failed"
            ? "failed"
            : eventType === "refund.processed"
              ? "processed"
              : entity.status,
        receipt: entity.receipt ?? null,
      },
      actor: RAZORPAY,
    });
    await db.webhookEvent.update({
      where: { id: rowId },
      data: {
        status: result.outcome === "unknown" ? "ignored" : "processed",
        processedAt: new Date(),
      },
    });
    if (
      result.refundId &&
      (result.outcome === "recorded" || result.outcome === "failed")
    ) {
      await notifyRefund(result.refundId);
    }
    return { status: 200, message: result.outcome };
  } catch (error) {
    await db.webhookEvent.update({
      where: { id: rowId },
      data: { status: "failed", error: String(error).slice(0, 500) },
    });
    console.error("Razorpay refund webhook failed", eventType, error);
    return { status: 500, message: "Will retry." };
  }
}
