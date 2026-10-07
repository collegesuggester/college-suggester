/**
 * Refund rules (ADM-03) that need no database: what can be refunded, how
 * much, and what an order is called afterwards. Pure, so they are unit-tested;
 * refunds.ts applies them.
 */
import { z } from "@/lib/zod";

import { OFFLINE_METHODS, type OfflineMethod } from "./offline";

/**
 * Orders that count as a sale. A partly refunded plan is still a sale (the
 * student kept the plan); a fully refunded one is not.
 */
export const SOLD_STATUSES = ["paid", "partially_refunded"] as const;

/** Orders where money came in at some point, refunded or not: for totals. */
export const MONEY_STATUSES = [
  "paid",
  "partially_refunded",
  "refunded",
] as const;

export function isRefundable(status: string): boolean {
  return status === "paid" || status === "partially_refunded";
}

/** What is left to give back, in paise. */
export function refundablePaise(order: {
  amountPaise: number;
  refundedPaise: number;
}): number {
  return Math.max(0, order.amountPaise - order.refundedPaise);
}

/** The order's status once `refundedPaise` of it has been given back. */
export function statusAfterRefunds(order: {
  amountPaise: number;
  refundedPaise: number;
}): "paid" | "partially_refunded" | "refunded" {
  if (order.refundedPaise <= 0) return "paid";
  return order.refundedPaise >= order.amountPaise
    ? "refunded"
    : "partially_refunded";
}

/** How the money goes back: through the gateway it came by, or by hand. */
export type RefundRoute = "gateway" | "offline";

export function refundRoute(gateway: string): RefundRoute {
  return gateway === "offline" ? "offline" : "gateway";
}

export type RefundError =
  "amount" | "tooMuch" | "reason" | "method" | "reference";

export const MAX_REFUND_REASON = 300;

/** "4,999", "₹ 4999.50" → paise; anything else → null. */
export function rupeesToPaise(input: unknown): number | null {
  if (typeof input !== "string" && typeof input !== "number") return null;
  const text = String(input).replace(/[,₹\s]/g, "");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return null;
  const [whole = "0", fraction = ""] = text.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return paise > 0 ? paise : null;
}

export function parseRefund(
  input: Record<string, unknown>,
  order: { amountPaise: number; refundedPaise: number; gateway: string },
):
  | {
      ok: true;
      values: {
        amountPaise: number;
        reason: string;
        /** Offline refunds only: how the money was returned. */
        method: OfflineMethod | null;
        reference: string | null;
      };
    }
  | { ok: false; error: RefundError } {
  const amountPaise = rupeesToPaise(input.amount);
  if (amountPaise === null) return { ok: false, error: "amount" };
  if (amountPaise > refundablePaise(order)) {
    return { ok: false, error: "tooMuch" };
  }

  const reason = z
    .string()
    .trim()
    .min(3)
    .max(MAX_REFUND_REASON)
    .safeParse(input.reason);
  if (!reason.success) return { ok: false, error: "reason" };

  if (refundRoute(order.gateway) === "gateway") {
    return {
      ok: true,
      values: {
        amountPaise,
        reason: reason.data,
        method: null,
        reference: null,
      },
    };
  }

  const method = z.enum(OFFLINE_METHODS).safeParse(input.method);
  if (!method.success) return { ok: false, error: "method" };
  const reference = z
    .string()
    .trim()
    .max(100)
    .optional()
    .safeParse(input.reference ?? undefined);
  if (!reference.success) return { ok: false, error: "reference" };
  return {
    ok: true,
    values: {
      amountPaise,
      reason: reason.data,
      method: method.data,
      reference: reference.data || null,
    },
  };
}

/** Paise as an amount box shows it: "4999", or "4999.50" when there are paise. */
export function paiseToInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

const REFUND_HOW: Record<string, string> = {
  razorpay: "through Razorpay",
  practice: "(practice gateway, no money moved)",
  cash: "in cash",
  bank_transfer: "by bank transfer",
  upi: "by UPI",
  cheque: "by cheque",
};

/** One refund as a line on the admin's lead page (English, like the panel). */
export function refundLine(
  refund: {
    amountPaise: number;
    status: "pending" | "processed" | "failed";
    method: string;
    reason: string;
    failedReason: string | null;
    createdAt: Date;
  },
  formatDate: (date: Date) => string,
): string {
  const amount = `₹${(refund.amountPaise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
  const how = REFUND_HOW[refund.method] ?? `by ${refund.method}`;
  const when = formatDate(refund.createdAt);
  if (refund.status === "failed") {
    return `Refund of ${amount} failed (${when}): ${refund.failedReason ?? "no reason given"}`;
  }
  return `${amount} ${refund.status === "pending" ? "refund on its way" : "refunded"} ${how}, ${when}: ${refund.reason}`;
}
