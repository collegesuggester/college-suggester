import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Talking to Razorpay (PAY-02, PAY-04), following its published API:
 * https://razorpay.com/docs/api/
 *
 * - An order is registered with Razorpay before the student pays, for the
 *   amount in our database.
 * - When the payment window closes successfully, the browser hands us three
 *   values. The signature proves they came from Razorpay: it is an HMAC of
 *   "order_id|payment_id" with our secret key, which the browser never sees.
 * - Razorpay also calls our webhook; its body is signed with the webhook
 *   secret, set in the Razorpay dashboard.
 *
 * Even with a valid signature, the payment itself is then fetched from
 * Razorpay, so the amount and status we record are Razorpay's own.
 *
 * No "server-only" here so the signature rules are unit-tested; nothing in
 * the browser imports this, and the secrets come in as arguments.
 */

export type RazorpayKeys = { keyId: string; keySecret: string };

function hmacHex(secret: string, text: string): string {
  return createHmac("sha256", secret).update(text).digest("hex");
}

function sameHex(expected: string, given: string): boolean {
  if (!/^[0-9a-f]+$/i.test(given) || given.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(given.toLowerCase(), "hex"),
  );
}

/** The checkout's success values really came from Razorpay. */
export function paymentSignatureValid(input: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!input.orderId || !input.paymentId || !input.keySecret) return false;
  return sameHex(
    hmacHex(input.keySecret, `${input.orderId}|${input.paymentId}`),
    input.signature,
  );
}

/** A webhook call really came from Razorpay (the body exactly as received). */
export function webhookSignatureValid(input: {
  rawBody: string;
  signature: string | null;
  webhookSecret: string;
}): boolean {
  if (!input.signature || !input.webhookSecret) return false;
  return sameHex(hmacHex(input.webhookSecret, input.rawBody), input.signature);
}

export type RazorpayPayment = {
  id: string;
  orderId: string | null;
  /** Paise */
  amount: number;
  currency: string;
  /** created, authorized, captured, refunded, failed */
  status: string;
  method: string | null;
  errorDescription: string | null;
};

type Fetch = typeof fetch;

const API = "https://api.razorpay.com/v1";

export class RazorpayError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "RazorpayError";
  }
}

function authHeader(keys: RazorpayKeys): string {
  return `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64")}`;
}

async function call<T>(
  keys: RazorpayKeys,
  fetcher: Fetch,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
): Promise<T> {
  const response = await fetcher(`${API}${path}`, {
    method: init.method,
    headers: {
      Authorization: authHeader(keys),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    // A payment call never waits forever.
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await response.json().catch(() => ({}))) as {
    error?: { description?: string };
  };
  if (!response.ok) {
    throw new RazorpayError(
      data.error?.description ?? `Razorpay answered ${response.status}`,
      response.status,
    );
  }
  return data as T;
}

/** Registers an order; returns Razorpay's id for it ("order_…"). */
export async function createRazorpayOrder(
  keys: RazorpayKeys,
  order: { code: string; amountPaise: number },
  fetcher: Fetch = fetch,
): Promise<string> {
  const created = await call<{ id: string }>(keys, fetcher, "/orders", {
    method: "POST",
    body: {
      amount: order.amountPaise,
      currency: "INR",
      // Shows in the Razorpay dashboard next to the payment.
      receipt: order.code,
      notes: { order_code: order.code },
    },
  });
  return created.id;
}

type RawPayment = {
  id: string;
  order_id?: string | null;
  amount: number;
  currency: string;
  status: string;
  method?: string | null;
  error_description?: string | null;
};

export function readRazorpayPayment(raw: RawPayment): RazorpayPayment {
  return {
    id: raw.id,
    orderId: raw.order_id ?? null,
    amount: raw.amount,
    currency: raw.currency,
    status: raw.status,
    method: raw.method ?? null,
    errorDescription: raw.error_description ?? null,
  };
}

export async function fetchRazorpayPayment(
  keys: RazorpayKeys,
  paymentId: string,
  fetcher: Fetch = fetch,
): Promise<RazorpayPayment> {
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) {
    throw new RazorpayError("Not a Razorpay payment id", 400);
  }
  return readRazorpayPayment(
    await call<RawPayment>(keys, fetcher, `/payments/${paymentId}`, {
      method: "GET",
    }),
  );
}

export type RazorpayRefund = {
  id: string;
  paymentId: string;
  /** Paise */
  amount: number;
  /** pending, processed, failed */
  status: string;
};

type RawRefund = {
  id: string;
  payment_id: string;
  amount: number;
  status: string;
};

export function readRazorpayRefund(raw: RawRefund): RazorpayRefund {
  return {
    id: raw.id,
    paymentId: raw.payment_id,
    amount: raw.amount,
    status: raw.status,
  };
}

/**
 * Gives back all or part of a captured payment, to the card, UPI account or
 * bank it came from. Razorpay usually answers "pending" and confirms with a
 * refund.processed (or refund.failed) webhook.
 */
export async function createRazorpayRefund(
  keys: RazorpayKeys,
  refund: {
    paymentId: string;
    amountPaise: number;
    /** Our refund's id, shown in the Razorpay dashboard. */
    receipt: string;
    orderCode: string;
  },
  fetcher: Fetch = fetch,
): Promise<RazorpayRefund> {
  if (!/^pay_[A-Za-z0-9]+$/.test(refund.paymentId)) {
    throw new RazorpayError("Not a Razorpay payment id", 400);
  }
  return readRazorpayRefund(
    await call<RawRefund>(
      keys,
      fetcher,
      `/payments/${refund.paymentId}/refund`,
      {
        method: "POST",
        body: {
          amount: refund.amountPaise,
          speed: "normal",
          receipt: refund.receipt,
          notes: { order_code: refund.orderCode },
        },
      },
    ),
  );
}

/**
 * Takes the money for a payment the bank has only authorised. Accounts are
 * normally set to capture automatically; this covers one that isn't, so a
 * student is never charged without getting their plan.
 */
export async function captureRazorpayPayment(
  keys: RazorpayKeys,
  payment: RazorpayPayment,
  fetcher: Fetch = fetch,
): Promise<RazorpayPayment> {
  return readRazorpayPayment(
    await call<RawPayment>(keys, fetcher, `/payments/${payment.id}/capture`, {
      method: "POST",
      body: { amount: payment.amount, currency: payment.currency },
    }),
  );
}
