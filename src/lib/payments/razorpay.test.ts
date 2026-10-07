import { describe, expect, it, vi } from "vitest";

import {
  captureRazorpayPayment,
  createRazorpayOrder,
  createRazorpayRefund,
  fetchRazorpayPayment,
  paymentSignatureValid,
  RazorpayError,
  webhookSignatureValid,
} from "./razorpay";

/**
 * Signatures below are HMAC-SHA256 values worked out once with Node's crypto
 * and written down, so a change to how we build them can't pass unnoticed.
 */
const PAYMENT = {
  orderId: "order_9A33XWu170gUtm",
  paymentId: "pay_29QQoUBi66xm2f",
  keySecret: "test_secret_123",
  signature: "eab16fd05960997216354fdf0a8961abd9f098420059cfbe1b37104e60ddcbce",
};

describe("paymentSignatureValid", () => {
  it("accepts the signature Razorpay makes for this order and payment", () => {
    expect(paymentSignatureValid(PAYMENT)).toBe(true);
    expect(
      paymentSignatureValid({
        ...PAYMENT,
        signature: PAYMENT.signature.toUpperCase(),
      }),
    ).toBe(true);
  });

  it("refuses it for another payment, another order or another key", () => {
    expect(
      paymentSignatureValid({ ...PAYMENT, paymentId: "pay_someoneElse" }),
    ).toBe(false);
    expect(paymentSignatureValid({ ...PAYMENT, orderId: "order_other" })).toBe(
      false,
    );
    expect(
      paymentSignatureValid({ ...PAYMENT, keySecret: "a_guessed_secret" }),
    ).toBe(false);
  });

  it("refuses rubbish and empty values without throwing", () => {
    for (const signature of ["", "not-hex", "abc", `${PAYMENT.signature}00`]) {
      expect(paymentSignatureValid({ ...PAYMENT, signature })).toBe(false);
    }
    expect(paymentSignatureValid({ ...PAYMENT, keySecret: "" })).toBe(false);
  });
});

describe("webhookSignatureValid", () => {
  const body = '{"event":"payment.captured"}';
  const signature =
    "4f463a57dd128675850163391f0311888616d57bccca75c774c9cdb28134f851";

  it("accepts the body exactly as Razorpay sent it", () => {
    expect(
      webhookSignatureValid({
        rawBody: body,
        signature,
        webhookSecret: "whsec_test",
      }),
    ).toBe(true);
  });

  it("refuses a body changed by even one character", () => {
    expect(
      webhookSignatureValid({
        rawBody: body.replace("captured", "capturex"),
        signature,
        webhookSecret: "whsec_test",
      }),
    ).toBe(false);
  });

  it("refuses a missing signature or an unset secret", () => {
    expect(
      webhookSignatureValid({
        rawBody: body,
        signature: null,
        webhookSecret: "whsec_test",
      }),
    ).toBe(false);
    expect(
      webhookSignatureValid({ rawBody: body, signature, webhookSecret: "" }),
    ).toBe(false);
  });
});

const KEYS = { keyId: "rzp_test_abc", keySecret: "secret_xyz" };

function fakeFetch(status: number, body: unknown) {
  return vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
}

describe("the Razorpay API calls", () => {
  it("registers an order for our amount, with our order code", async () => {
    const fetcher = fakeFetch(200, { id: "order_ABC" });
    expect(
      await createRazorpayOrder(
        KEYS,
        { code: "ORD-2026-000045", amountPaise: 500_000 },
        fetcher,
      ),
    ).toBe("order_ABC");

    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from("rzp_test_abc:secret_xyz").toString("base64")}`,
    );
    expect(JSON.parse(init.body as string)).toEqual({
      amount: 500_000,
      currency: "INR",
      receipt: "ORD-2026-000045",
      notes: { order_code: "ORD-2026-000045" },
    });
  });

  it("reads a payment as Razorpay reports it", async () => {
    const fetcher = fakeFetch(200, {
      id: "pay_ABC",
      order_id: "order_ABC",
      amount: 500_000,
      currency: "INR",
      status: "captured",
      method: "upi",
    });
    expect(await fetchRazorpayPayment(KEYS, "pay_ABC", fetcher)).toEqual({
      id: "pay_ABC",
      orderId: "order_ABC",
      amount: 500_000,
      currency: "INR",
      status: "captured",
      method: "upi",
      errorDescription: null,
    });
    expect((fetcher.mock.calls[0] as unknown as [string])[0]).toBe(
      "https://api.razorpay.com/v1/payments/pay_ABC",
    );
  });

  it("never puts a strange payment id into the address", async () => {
    const fetcher = fakeFetch(200, {});
    await expect(
      fetchRazorpayPayment(KEYS, "pay_1/../../orders", fetcher),
    ).rejects.toBeInstanceOf(RazorpayError);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("captures an authorised payment for its own amount", async () => {
    const fetcher = fakeFetch(200, {
      id: "pay_ABC",
      order_id: "order_ABC",
      amount: 500_000,
      currency: "INR",
      status: "captured",
    });
    const captured = await captureRazorpayPayment(
      KEYS,
      {
        id: "pay_ABC",
        orderId: "order_ABC",
        amount: 500_000,
        currency: "INR",
        status: "authorized",
        method: "card",
        errorDescription: null,
      },
      fetcher,
    );
    expect(captured.status).toBe("captured");
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.razorpay.com/v1/payments/pay_ABC/capture");
    expect(JSON.parse(init.body as string)).toEqual({
      amount: 500_000,
      currency: "INR",
    });
  });

  it("refunds part of a payment, with our refund and order ids", async () => {
    const fetcher = fakeFetch(200, {
      id: "rfnd_ABC",
      entity: "refund",
      payment_id: "pay_ABC",
      amount: 100_000,
      currency: "INR",
      status: "pending",
    });
    expect(
      await createRazorpayRefund(
        KEYS,
        {
          paymentId: "pay_ABC",
          amountPaise: 100_000,
          receipt: "0199c0de-0000-7000-8000-000000000001",
          orderCode: "ORD-2026-000045",
        },
        fetcher,
      ),
    ).toEqual({
      id: "rfnd_ABC",
      paymentId: "pay_ABC",
      amount: 100_000,
      status: "pending",
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.razorpay.com/v1/payments/pay_ABC/refund");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      amount: 100_000,
      speed: "normal",
      receipt: "0199c0de-0000-7000-8000-000000000001",
      notes: { order_code: "ORD-2026-000045" },
    });
  });

  it("never refunds to a strange payment id", async () => {
    const fetcher = fakeFetch(200, {});
    await expect(
      createRazorpayRefund(
        KEYS,
        {
          paymentId: "offline_123",
          amountPaise: 100,
          receipt: "r",
          orderCode: "ORD-1",
        },
        fetcher,
      ),
    ).rejects.toBeInstanceOf(RazorpayError);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("turns Razorpay's error into a message we can log", async () => {
    const fetcher = fakeFetch(401, {
      error: { description: "Authentication failed" },
    });
    await expect(
      createRazorpayOrder(KEYS, { code: "ORD-1", amountPaise: 100 }, fetcher),
    ).rejects.toThrow("Authentication failed");
  });
});
