import { describe, expect, it } from "vitest";

import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";

import {
  type PaidOrderFacts,
  paymentAlertEmail,
  receiptEmail,
  type ReceiptWords,
} from "./notice-text";

const ORDER: PaidOrderFacts = {
  code: "ORD-2026-000045",
  planName: "Standard",
  amountPaise: 500_000,
  paidAt: new Date("2026-10-03T05:00:00Z"),
  method: "upi",
  gatewayPaymentId: "pay_ABC123",
  studentName: "Priya Nayak",
  leadCode: "LD-000012",
  mentorName: null,
  dedicatedMentor: false,
};

/** The receipt's words from a messages file, filled in the simple way. */
function wordsFrom(messages: typeof en): ReceiptWords {
  const m = messages.PaymentEmail;
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
  return {
    subject: (v) => fill(m.subject, v),
    greeting: (v) => fill(m.greeting, v),
    thanks: m.thanks,
    plan: m.plan,
    amount: m.amount,
    orderId: m.orderId,
    paymentId: m.paymentId,
    paidOn: m.paidOn,
    mentorAssigned: (v) => fill(m.mentorAssigned, v),
    mentorSoon: m.mentorSoon,
    dashboard: (v) => fill(m.dashboard, v),
    signOff: m.signOff,
  };
}

const OPTIONS = {
  locale: "en",
  dashboardUrl: "https://example.test/student/subscription",
};

describe("the student's receipt", () => {
  it("says what was bought, for how much, and how to find it again", () => {
    const { subject, text } = receiptEmail(ORDER, wordsFrom(en), OPTIONS);
    expect(subject).toBe("Payment received: ORD-2026-000045");
    expect(text).toContain("Dear Priya Nayak,");
    expect(text).toContain("Plan: Standard");
    expect(text).toContain("Amount paid: ₹5,000");
    expect(text).toContain("Order ID: ORD-2026-000045");
    expect(text).toContain("Payment ID: pay_ABC123");
    expect(text).toContain("3 October 2026");
    expect(text).toContain("https://example.test/student/subscription");
  });

  it("names the mentor once there is one", () => {
    expect(receiptEmail(ORDER, wordsFrom(en), OPTIONS).text).toContain(
      "We are assigning your mentor",
    );
    expect(
      receiptEmail({ ...ORDER, mentorName: "Anil Das" }, wordsFrom(en), OPTIONS)
        .text,
    ).toContain("Your mentor, Anil Das, will call you");
  });

  it("is written in the student's language", () => {
    const { subject, text } = receiptEmail(ORDER, wordsFrom(hi), {
      ...OPTIONS,
      locale: "hi",
    });
    expect(subject).toBe("भुगतान प्राप्त हुआ: ORD-2026-000045");
    expect(text).toContain("प्रिय Priya Nayak,");
  });
});

describe("the client's payment alert", () => {
  it("says who paid what, and asks for a mentor when there is none", () => {
    const { subject, text } = paymentAlertEmail(
      ORDER,
      "https://example.test/admin/leads/LD-000012",
    );
    expect(subject).toBe(
      "Payment received: ORD-2026-000045, ₹5,000 (Standard)",
    );
    expect(text).toContain("Priya Nayak (LD-000012) paid ₹5,000 for Standard.");
    expect(text).toContain("Payment: pay_ABC123 (upi)");
    expect(text).toContain("No mentor yet: assign a partner");
    expect(text).toContain("https://example.test/admin/leads/LD-000012");
  });

  it("flags a Dedicated Mentor plan", () => {
    expect(
      paymentAlertEmail(
        { ...ORDER, dedicatedMentor: true, mentorName: "Anil Das" },
        "https://example.test",
      ).text,
    ).toContain("This plan includes a Dedicated Mentor.");
  });
});
