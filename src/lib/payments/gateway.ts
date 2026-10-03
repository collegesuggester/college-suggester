import "server-only";

import { createRazorpayOrder, type RazorpayKeys } from "./razorpay";

/**
 * Who takes the money (PAY-02). One module, so the gateway can change without
 * touching the checkout, the same way SMS codes are sent (lib/auth/otp-sender).
 *
 * PAYMENT_GATEWAY chooses:
 * - "razorpay": Razorpay's payment window (UPI, cards, net banking, wallets).
 *   Needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET; test keys (rzp_test_…)
 *   move no real money, live keys (rzp_live_…) do.
 * - "practice": no money moves. The order page offers "pay" and "fail"
 *   buttons instead of a payment window — for a developer's machine and
 *   the browser tests ONLY, never a live server.
 * - unset, or Razorpay without its keys: no gateway, so plan buttons keep
 *   leading to the enquiry form.
 */

export type GatewayName = "practice" | "razorpay";

export type PaymentGateway = {
  name: GatewayName;
  /** Registers the order with the gateway; returns the gateway's own id. */
  createOrder(order: {
    code: string;
    amountPaise: number;
  }): Promise<{ gatewayOrderId: string }>;
};

const practiceGateway: PaymentGateway = {
  name: "practice",
  async createOrder({ code }) {
    return { gatewayOrderId: `practice_${code}` };
  },
};

/** The Razorpay keys, or null when they aren't both set and well formed. */
export function razorpayKeys(): RazorpayKeys | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  return /^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId) && keySecret
    ? { keyId, keySecret }
    : null;
}

function razorpayGateway(keys: RazorpayKeys): PaymentGateway {
  return {
    name: "razorpay",
    async createOrder(order) {
      return { gatewayOrderId: await createRazorpayOrder(keys, order) };
    },
  };
}

/** The configured gateway, or null when online payment is switched off. */
export function getPaymentGateway(): PaymentGateway | null {
  switch (process.env.PAYMENT_GATEWAY) {
    case "practice":
      return practiceGateway;
    case "razorpay": {
      const keys = razorpayKeys();
      return keys ? razorpayGateway(keys) : null;
    }
    default:
      return null;
  }
}
