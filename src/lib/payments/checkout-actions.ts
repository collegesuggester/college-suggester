"use server";

import { randomUUID } from "node:crypto";

import type { Route } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";

import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { readAttribution } from "@/lib/leads/attribution";
import {
  leadFormObject,
  type LeadFormErrors,
  parseLeadForm,
} from "@/lib/leads/lead-schema";
import { recordLead } from "@/lib/leads/record-lead";
import { createRateLimiter } from "@/lib/security/rate-limit";

import { checkoutAvailable } from "./availability";
import { getPaymentGateway, razorpayKeys } from "./gateway";
import {
  createPlanOrder,
  getStudentOrder,
  markOrderPaid,
  recordFailedPayment,
} from "./orders";
import { applyPartnerLink } from "./partner-credit";
import { notifyOrderPaid } from "./payment-notices";
import { fetchRazorpayPayment, paymentSignatureValid } from "./razorpay";
import { settleRazorpayPayment } from "./razorpay-settle";

/**
 * The checkout (PAY-01): the signed-in student confirms their details, an
 * order is made at the plan's price from the database, and they go on to pay.
 * Server Actions can be called directly, so who is asking, and for what, is
 * checked here again whatever the page showed.
 */

export type CheckoutState =
  | { status: "idle" }
  | { status: "invalid"; errors: LeadFormErrors }
  | {
      status: "error";
      reason: "signIn" | "unavailable" | "noPlan" | "gatewayError" | "tooMany";
    };

// A student makes one or two orders; dozens in minutes is a script.
const orderLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

function localeFrom(formData: FormData) {
  const value = String(formData.get("locale") ?? "");
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

export async function startCheckout(
  _previous: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const user = await getSignedInUser();
  if (user?.role !== "student") return { status: "error", reason: "signIn" };
  const gateway = getPaymentGateway();
  if (!gateway || !checkoutAvailable()) {
    return { status: "error", reason: "unavailable" };
  }
  if (!orderLimiter.check(user.id).allowed) {
    return { status: "error", reason: "tooMany" };
  }

  const account = await db.user.findUnique({
    where: { id: user.id },
    select: { phone: true, name: true },
  });
  if (!account?.phone) return { status: "error", reason: "signIn" };

  const locale = localeFrom(formData);
  const planSlug = String(formData.get("planSlug") ?? "");

  // The details step is an enquiry about this plan: the same checks and the
  // same lead rules as every other form, for the number they signed in with.
  const parsed = parseLeadForm({
    ...leadFormObject(formData),
    phone: account.phone,
    whatsappSameAsPhone: "on",
    formType: "plan_interest",
    planSlug,
    sourcePage: `/checkout/${planSlug}`,
    locale,
  });
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors };

  const requestHeaders = await headers();
  await recordLead(
    parsed.values,
    readAttribution({ referrer: requestHeaders.get("referer") }),
  );
  const lead = await db.lead.findUniqueOrThrow({
    where: { phone: account.phone },
    select: { id: true, studentUserId: true },
  });
  // A lead made just now, after they signed in, isn't linked to them yet.
  if (lead.studentUserId === null) {
    await db.lead.updateMany({
      where: { id: lead.id, studentUserId: null },
      data: { studentUserId: user.id, phoneVerified: true },
    });
  }
  // "Student" is the placeholder until they tell us their name.
  if (account.name === "Student") {
    await db.user.update({
      where: { id: user.id },
      data: { name: parsed.values.name },
    });
  }

  // Bought through a partner's payment link: credit the sale (when it is
  // theirs to credit) and give a student with no partner to them.
  const creditedPartnerId = await applyPartnerLink(
    lead.id,
    formData.get("ref"),
  );

  const order = await createPlanOrder({
    studentUserId: user.id,
    leadId: lead.id,
    planSlug,
    locale,
    gateway,
    creditedPartnerId,
  });
  if (!order.ok) return { status: "error", reason: order.reason };

  redirect(localizedPath(locale, `/student/orders/${order.code}`) as Route);
}

/**
 * The practice gateway's "pay" and "decline" buttons. Refused unless the
 * practice gateway is the one configured, so it can never mark a real order
 * paid on a live server.
 */
export async function payPractice(formData: FormData): Promise<void> {
  const locale = localeFrom(formData);
  const code = String(formData.get("code") ?? "");
  const orderPath = localizedPath(locale, `/student/orders/${code}`) as Route;

  const user = await getSignedInUser();
  if (user?.role !== "student" || getPaymentGateway()?.name !== "practice") {
    redirect(localizedPath(locale, "/student") as Route);
  }
  const order = await getStudentOrder(code, user.id);
  if (!order || order.status !== "created" || order.gateway !== "practice") {
    redirect(orderPath);
  }

  const paymentId = `practice_pay_${randomUUID()}`;
  if (formData.get("outcome") === "decline") {
    await recordFailedPayment({
      orderId: order.id,
      gatewayPaymentId: paymentId,
      method: "upi",
      amountPaise: order.amountPaise,
      reason: "Declined (practice payment)",
    });
    redirect(orderPath);
  }

  const lead = await db.lead.findFirst({
    where: { studentUserId: user.id },
    select: { code: true },
  });
  const label = lead ? `Student (${lead.code})` : "Student";
  const paid = await markOrderPaid({
    orderId: order.id,
    gatewayPaymentId: paymentId,
    method: "upi",
    amountPaise: order.amountPaise,
    actor: { id: user.id, name: label, role: "student" },
  });
  if (paid.status === "paid") await notifyOrderPaid(order.id);
  redirect(localizedPath(locale, `/student/orders/${code}?welcome=1`) as Route);
}

export type RazorpayResult =
  | { status: "paid"; next: string }
  | { status: "failed" }
  | { status: "error"; reason: "notYours" | "badSignature" | "gateway" };

async function studentLabel(userId: string): Promise<string> {
  const lead = await db.lead.findFirst({
    where: { studentUserId: userId },
    select: { code: true },
  });
  return lead ? `Student (${lead.code})` : "Student";
}

/**
 * Razorpay's payment window closed with a payment (PAY-04). The three values
 * come from the browser, so: the order must be this student's, the signature
 * must be Razorpay's, and then the payment is fetched from Razorpay itself,
 * whose amount and status are what we record.
 */
export async function confirmRazorpayPayment(input: {
  code: string;
  locale: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<RazorpayResult> {
  const user = await getSignedInUser();
  const keys = razorpayKeys();
  if (user?.role !== "student" || !keys) {
    return { status: "error", reason: "notYours" };
  }
  const order = await getStudentOrder(String(input.code), user.id);
  if (
    !order ||
    order.gateway !== "razorpay" ||
    order.gatewayOrderId !== input.razorpayOrderId
  ) {
    return { status: "error", reason: "notYours" };
  }
  if (
    !paymentSignatureValid({
      orderId: input.razorpayOrderId,
      paymentId: String(input.razorpayPaymentId),
      signature: String(input.razorpaySignature),
      keySecret: keys.keySecret,
    })
  ) {
    return { status: "error", reason: "badSignature" };
  }

  try {
    const payment = await fetchRazorpayPayment(keys, input.razorpayPaymentId);
    const result = await settleRazorpayPayment({
      keys,
      payment,
      actor: {
        id: user.id,
        name: await studentLabel(user.id),
        role: "student",
      },
    });
    if (result.status === "paid" || result.status === "alreadyPaid") {
      const locale = hasLocale(routing.locales, input.locale)
        ? input.locale
        : routing.defaultLocale;
      return {
        status: "paid",
        next: localizedPath(locale, `/student/orders/${order.code}?welcome=1`),
      };
    }
    return result.status === "failedRecorded"
      ? { status: "failed" }
      : { status: "error", reason: "gateway" };
  } catch (error) {
    // Razorpay unreachable: the webhook will still settle it.
    console.error("Confirming a Razorpay payment failed.", error);
    return { status: "error", reason: "gateway" };
  }
}

/**
 * Razorpay's window reported a declined payment. Recorded only after asking
 * Razorpay about that payment, so nobody can mark someone's order "failed".
 */
export async function reportRazorpayFailure(input: {
  code: string;
  razorpayPaymentId: string;
}): Promise<void> {
  const user = await getSignedInUser();
  const keys = razorpayKeys();
  if (user?.role !== "student" || !keys) return;
  const order = await getStudentOrder(String(input.code), user.id);
  if (!order || order.gateway !== "razorpay" || order.status !== "created") {
    return;
  }
  try {
    const payment = await fetchRazorpayPayment(
      keys,
      String(input.razorpayPaymentId),
    );
    if (payment.orderId === order.gatewayOrderId) {
      await settleRazorpayPayment({
        keys,
        payment,
        actor: {
          id: user.id,
          name: await studentLabel(user.id),
          role: "student",
        },
      });
    }
  } catch (error) {
    console.error("Recording a declined Razorpay payment failed.", error);
  }
}
