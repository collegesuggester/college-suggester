import "server-only";

/**
 * Who takes the money (PAY-02). One module, so the gateway can change without
 * touching the checkout, the same way SMS codes are sent (lib/auth/otp-sender).
 *
 * PAYMENT_GATEWAY chooses:
 * - "practice": no money moves. The order page offers "pay" and "fail"
 *   buttons instead of a real payment window — for a developer's machine and
 *   the browser tests ONLY, never a live server.
 * - unset: no gateway, so plan buttons keep leading to the enquiry form.
 *
 * Razorpay is added when the client's account (test keys) exists: its
 * checkout window, the signature check and the payment webhook (PAY-04).
 */

export type GatewayName = "practice";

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

/** The configured gateway, or null when online payment is switched off. */
export function getPaymentGateway(): PaymentGateway | null {
  switch (process.env.PAYMENT_GATEWAY) {
    case "practice":
      return practiceGateway;
    default:
      return null;
  }
}
