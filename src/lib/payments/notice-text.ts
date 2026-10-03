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
