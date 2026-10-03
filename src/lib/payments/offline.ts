/**
 * Recording a payment made outside the website (ADM-03): cash at the office,
 * a bank transfer, UPI straight to the client's account, or a cheque. The
 * admin types it in; it then counts exactly like an online payment. Pure,
 * so the form's rules are tested.
 */
import { z } from "@/lib/zod";

export const OFFLINE_METHODS = [
  "cash",
  "bank_transfer",
  "upi",
  "cheque",
] as const;
export type OfflineMethod = (typeof OFFLINE_METHODS)[number];

export function isOfflineMethod(value: unknown): value is OfflineMethod {
  return (
    typeof value === "string" &&
    OFFLINE_METHODS.includes(value as OfflineMethod)
  );
}

export const OFFLINE_METHOD_LABELS: Record<OfflineMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank transfer",
  upi: "UPI to our account",
  cheque: "Cheque",
};

/** The largest single payment the form takes: a typo guard, ₹5 lakh. */
export const MAX_OFFLINE_RUPEES = 500_000;

export type OfflineError =
  "plan" | "amount" | "method" | "paidOn" | "reference";

function indianToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    now,
  );
}

export function parseOfflinePayment(
  input: Record<string, unknown>,
  now = new Date(),
):
  | {
      ok: true;
      values: {
        planSlug: string;
        amountPaise: number;
        method: OfflineMethod;
        reference: string | null;
        /** Noon in India on the day it was paid, so the date never shifts. */
        paidAt: Date;
        creditPartner: boolean;
      };
    }
  | { ok: false; error: OfflineError } {
  const schema = z.object({
    planSlug: z.string().regex(/^[a-z0-9-]{1,120}$/, "plan"),
    amount: z.preprocess(
      (value) =>
        typeof value === "string"
          ? Number(value.replace(/[,₹\s]/g, ""))
          : value,
      z
        .number("amount")
        .int("amount")
        .min(1, "amount")
        .max(MAX_OFFLINE_RUPEES, "amount"),
    ),
    method: z.enum(OFFLINE_METHODS, "method"),
    reference: z
      .preprocess(
        (value) => (typeof value === "string" ? value.trim() : ""),
        z.string().max(100, "reference"),
      )
      .transform((value) => (value === "" ? null : value)),
    paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "paidOn"),
    creditPartner: z.preprocess(
      (value) => value === "on" || value === true,
      z.boolean(),
    ),
  });
  const result = schema.safeParse(input);
  if (!result.success) {
    const message = result.error.issues[0]?.message;
    const known: OfflineError[] = [
      "plan",
      "amount",
      "method",
      "paidOn",
      "reference",
    ];
    return {
      ok: false,
      error: known.includes(message as OfflineError)
        ? (message as OfflineError)
        : "amount",
    };
  }
  const { paidOn } = result.data;
  const paidAt = new Date(`${paidOn}T12:00:00+05:30`);
  const today = indianToday(now);
  const yearAgo = indianToday(new Date(now.getTime() - 366 * 24 * 60 * 60_000));
  // A real calendar day, not in the future, and not more than a year back.
  if (
    Number.isNaN(paidAt.getTime()) ||
    indianToday(paidAt) !== paidOn ||
    paidOn > today ||
    paidOn < yearAgo
  ) {
    return { ok: false, error: "paidOn" };
  }
  return {
    ok: true,
    values: {
      planSlug: result.data.planSlug,
      amountPaise: result.data.amount * 100,
      method: result.data.method,
      reference: result.data.reference,
      paidAt,
      creditPartner: result.data.creditPartner,
    },
  };
}

export const SUBSCRIPTION_STATUSES = [
  "active",
  "completed",
  "cancelled",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function isSubscriptionStatus(
  value: unknown,
): value is SubscriptionStatus {
  return (
    typeof value === "string" &&
    SUBSCRIPTION_STATUSES.includes(value as SubscriptionStatus)
  );
}
