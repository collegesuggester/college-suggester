import { describe, expect, it } from "vitest";

import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";

import {
  type PaidOrderFacts,
  paymentAlertEmail,
  receiptEmail,
  type ReceiptWords,
  refundAlertEmail,
  refundEmail,
  type RefundFacts,
  type RefundWords,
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

const REFUND: RefundFacts = {
  code: "ORD-2026-000045",
  planName: "Standard",
  amountPaise: 200_000,
  online: true,
  planEnded: false,
  studentName: "Priya Nayak",
  leadCode: "LD-000012",
  reason: "Joined another counsellor",
  failedReason: null,
};

function refundWordsFrom(messages: typeof en): RefundWords {
  const m = messages.RefundEmail;
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
  return {
    subject: (v) => fill(m.subject, v),
    greeting: (v) => fill(m.greeting, v),
    online: (v) => fill(m.online, v),
    offline: (v) => fill(m.offline, v),
    planEnded: m.planEnded,
    dashboard: (v) => fill(m.dashboard, v),
    signOff: m.signOff,
  };
}

describe("the student's refund email", () => {
  const url = "https://example.test/student/payments";

  it("says how much went back, and how long the bank takes", () => {
    const { subject, text } = refundEmail(REFUND, refundWordsFrom(en), url);
    expect(subject).toBe("Refund for order ORD-2026-000045");
    expect(text).toContain("Dear Priya Nayak,");
    expect(text).toContain(
      "We have refunded ₹2,000 for your Standard plan (order ORD-2026-000045).",
    );
    expect(text).toContain("5 to 7 working days");
    expect(text).not.toContain("Your plan has now ended");
    expect(text).toContain(url);
  });

  it("for money returned by hand, and a plan that has ended", () => {
    const { text } = refundEmail(
      { ...REFUND, online: false, planEnded: true },
      refundWordsFrom(en),
      url,
    );
    expect(text).toContain("We have returned ₹2,000 to you");
    expect(text).not.toContain("working days");
    expect(text).toContain("Your plan has now ended.");
  });

  it("is written in the student's language", () => {
    expect(refundEmail(REFUND, refundWordsFrom(hi), url).subject).toBe(
      "ऑर्डर ORD-2026-000045 का रिफ़ंड",
    );
  });
});

describe("the client's refund alert", () => {
  it("says who got what back, and why", () => {
    const { subject, text } = refundAlertEmail(
      { ...REFUND, planEnded: true },
      "https://example.test/admin/leads/LD-000012",
    );
    expect(subject).toBe("Refund: ORD-2026-000045, ₹2,000 (Standard)");
    expect(text).toContain("Reason: Joined another counsellor");
    expect(text).toContain("the plan has ended");
  });

  it("raises a refund the gateway refused", () => {
    const { subject, text } = refundAlertEmail(
      { ...REFUND, failedReason: "Payment too old" },
      "https://example.test/admin/leads/LD-000012",
    );
    expect(subject).toBe("Refund failed: ORD-2026-000045, ₹2,000");
    expect(text).toContain("failed: Payment too old.");
    expect(text).toContain("The money is still with us.");
  });
});
