import { razorpayKeys } from "@/lib/payments/gateway";
import { handleRazorpayWebhook } from "@/lib/payments/razorpay-settle";

/**
 * Razorpay's webhook (PAY-04). Set up in the Razorpay dashboard (Settings →
 * Webhooks) with this address on the live domain, the secret in
 * RAZORPAY_WEBHOOK_SECRET, and the events payment.captured, payment.failed
 * and order.paid. Every call is checked against that secret before anything
 * is read; see lib/payments/razorpay-settle.ts.
 */
export async function POST(request: Request) {
  // The signature covers the body exactly as sent, so read it as text.
  const rawBody = await request.text();
  const outcome = await handleRazorpayWebhook({
    rawBody,
    signature: request.headers.get("x-razorpay-signature"),
    eventIdHeader: request.headers.get("x-razorpay-event-id"),
    keys: razorpayKeys(),
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "",
  });
  return new Response(outcome.message, {
    status: outcome.status,
    headers: { "Cache-Control": "no-store" },
  });
}
