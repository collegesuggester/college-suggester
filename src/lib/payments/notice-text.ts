/**
 * The words of the two "payment received" emails (PAY-05, interim: a GST
 * invoice follows once the client's business details are in). Pure, so the
 * wording is unit-tested; payment-notices.ts sends them.
 */
import { formatRupees } from "@/lib/catalogue/format";

import { paiseToRupees } from "./rules";

export type PaidOrderFacts = {
  code: string;
  planName: string;
  amountPaise: number;
  paidAt: Date;
  method: string | null;
  gatewayPaymentId: string;
  studentName: string;
  leadCode: string;
  mentorName: string | null;
  dedicatedMentor: boolean;
};

/** The receipt's words in the student's language (the "PaymentEmail" messages). */
export type ReceiptWords = {
  subject: (values: { code: string }) => string;
  greeting: (values: { name: string }) => string;
  thanks: string;
  plan: string;
  amount: string;
  orderId: string;
  paymentId: string;
  paidOn: string;
  mentorAssigned: (values: { name: string }) => string;
  mentorSoon: string;
  dashboard: (values: { url: string }) => string;
  signOff: string;
};

export function receiptEmail(
  order: PaidOrderFacts,
  words: ReceiptWords,
  options: { locale: string; dashboardUrl: string },
): { subject: string; text: string } {
  const day = new Intl.DateTimeFormat(`${options.locale}-IN`, {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
  const text = [
    words.greeting({ name: order.studentName }),
    "",
    words.thanks,
    "",
    `${words.plan}: ${order.planName}`,
    `${words.amount}: ${formatRupees(paiseToRupees(order.amountPaise))}`,
    `${words.orderId}: ${order.code}`,
    `${words.paymentId}: ${order.gatewayPaymentId}`,
    `${words.paidOn}: ${day.format(order.paidAt)}`,
    "",
    order.mentorName
      ? words.mentorAssigned({ name: order.mentorName })
      : words.mentorSoon,
    "",
    words.dashboard({ url: options.dashboardUrl }),
    "",
    words.signOff,
  ].join("\n");
  return { subject: words.subject({ code: order.code }), text };
}

export type RefundFacts = {
  code: string;
  planName: string;
  /** This refund, in paise. */
  amountPaise: number;
  /** Back through the gateway it was paid by, rather than by hand. */
  online: boolean;
  /** Nothing is left of the payment, so the plan has ended. */
  planEnded: boolean;
  studentName: string;
  leadCode: string;
  reason: string;
  failedReason: string | null;
};

/** The refund email's words in the student's language ("RefundEmail"). */
export type RefundWords = {
  subject: (values: { code: string }) => string;
  greeting: (values: { name: string }) => string;
  online: (values: { amount: string; plan: string; code: string }) => string;
  offline: (values: { amount: string; plan: string; code: string }) => string;
  planEnded: string;
  dashboard: (values: { url: string }) => string;
  signOff: string;
};

export function refundEmail(
  refund: RefundFacts,
  words: RefundWords,
  dashboardUrl: string,
): { subject: string; text: string } {
  const values = {
    amount: formatRupees(paiseToRupees(refund.amountPaise)),
    plan: refund.planName,
    code: refund.code,
  };
  return {
    subject: words.subject({ code: refund.code }),
    text: [
      words.greeting({ name: refund.studentName }),
      "",
      refund.online ? words.online(values) : words.offline(values),
      ...(refund.planEnded ? ["", words.planEnded] : []),
      "",
      words.dashboard({ url: dashboardUrl }),
      "",
      words.signOff,
    ].join("\n"),
  };
}

/** For the client's team: a refund made, or one the gateway refused. */
export function refundAlertEmail(
  refund: RefundFacts,
  adminUrl: string,
): { subject: string; text: string } {
  const amount = formatRupees(paiseToRupees(refund.amountPaise));
  if (refund.failedReason) {
    return {
      subject: `Refund failed: ${refund.code}, ${amount}`,
      text: [
        `The refund of ${amount} to ${refund.studentName} (${refund.leadCode}) for ${refund.code} failed: ${refund.failedReason}.`,
        "The money is still with us. Try again, or return it another way and record that.",
        "",
        `Open the lead: ${adminUrl}`,
      ].join("\n"),
    };
  }
  return {
    subject: `Refund: ${refund.code}, ${amount} (${refund.planName})`,
    text: [
      `${amount} refunded to ${refund.studentName} (${refund.leadCode}) for ${refund.planName}, order ${refund.code}.`,
      `Reason: ${refund.reason}`,
      refund.planEnded
        ? "Nothing is left of the payment: the plan has ended."
        : null,
      "",
      `Open the lead: ${adminUrl}`,
    ]
      .filter((line) => line !== null)
      .join("\n"),
  };
}

/** For the client's team, in English like the rest of the panel. */
export function paymentAlertEmail(
  order: PaidOrderFacts,
  adminUrl: string,
): { subject: string; text: string } {
  const amount = formatRupees(paiseToRupees(order.amountPaise));
  const text = [
    `${order.studentName} (${order.leadCode}) paid ${amount} for ${order.planName}.`,
    `Order: ${order.code}`,
    `Payment: ${order.gatewayPaymentId}${order.method ? ` (${order.method})` : ""}`,
    order.mentorName
      ? `Mentor: ${order.mentorName}`
      : "No mentor yet: assign a partner to this student today.",
    order.dedicatedMentor ? "This plan includes a Dedicated Mentor." : null,
    "",
    `Open the lead: ${adminUrl}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
  return {
    subject: `Payment received: ${order.code}, ${amount} (${order.planName})`,
    text,
  };
}
