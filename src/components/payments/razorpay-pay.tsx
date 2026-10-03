"use client";

import { Lock, ShieldCheck } from "lucide-react";
import Script from "next/script";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import {
  confirmRazorpayPayment,
  reportRazorpayFailure,
} from "@/lib/payments/checkout-actions";

type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayFailure = {
  error?: { metadata?: { payment_id?: string } };
};

type RazorpayCheckout = {
  open(): void;
  on(
    event: "payment.failed",
    handler: (response: RazorpayFailure) => void,
  ): void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

/**
 * Razorpay's payment window (PAY-02): UPI, cards, net banking and wallets,
 * run entirely by Razorpay — card numbers never touch our site. When it
 * closes, the server checks the result with Razorpay before anything is
 * recorded (lib/payments/checkout-actions.ts). The script carries the page's
 * nonce, which the Content-Security-Policy requires.
 */
export function RazorpayPay({
  code,
  locale,
  keyId,
  razorpayOrderId,
  amountPaise,
  planName,
  prefill,
  payLabel,
  nonce,
}: {
  code: string;
  locale: string;
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  planName: string;
  prefill: { name: string; email: string | null; contact: string | null };
  payLabel: string;
  nonce?: string;
}) {
  const t = useTranslations("Checkout");
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function open() {
    if (!window.Razorpay) return;
    setBusy(true);
    setProblem(null);
    const checkout = new window.Razorpay({
      key: keyId,
      order_id: razorpayOrderId,
      amount: amountPaise,
      currency: "INR",
      name: "College Suggester",
      description: planName,
      prefill: {
        name: prefill.name,
        ...(prefill.email ? { email: prefill.email } : {}),
        ...(prefill.contact ? { contact: `+${prefill.contact}` } : {}),
      },
      notes: { order_code: code },
      theme: { color: "#1a56db" },
      modal: { ondismiss: () => setBusy(false) },
      handler: async (response: RazorpaySuccess) => {
        const result = await confirmRazorpayPayment({
          code,
          locale,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
        if (result.status === "paid") {
          // A full load, so every page shows the plan as active at once.
          window.location.assign(result.next);
          return;
        }
        setBusy(false);
        if (result.status === "failed") {
          router.refresh();
        } else {
          setProblem(t("razorpayCheckProblem"));
        }
      },
    });
    checkout.on("payment.failed", (response) => {
      const paymentId = response.error?.metadata?.payment_id;
      if (paymentId) {
        void reportRazorpayFailure({ code, razorpayPaymentId: paymentId });
      }
    });
    checkout.open();
  }

  return (
    <div>
      <Script
        src={SCRIPT}
        strategy="afterInteractive"
        nonce={nonce}
        onReady={() => setReady(true)}
      />
      <Button
        type="button"
        variant="gold"
        size="lg"
        block
        loading={busy}
        disabled={!ready}
        onClick={open}
      >
        <Lock aria-hidden="true" className="size-4" />
        {payLabel}
      </Button>
      {problem && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {problem}
        </p>
      )}
      <p className="mt-3 flex items-center gap-2 text-sm text-gray-600">
        <ShieldCheck
          aria-hidden="true"
          className="size-5 shrink-0 text-green-600"
        />
        {t("razorpayNote")}
      </p>
    </div>
  );
}
