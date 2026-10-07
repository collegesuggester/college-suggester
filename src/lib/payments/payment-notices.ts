import "server-only";

import { getTranslations } from "next-intl/server";

import { siteConfig } from "@/config/site";
import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notifications/email";

import {
  paymentAlertEmail,
  receiptEmail,
  refundAlertEmail,
  refundEmail,
} from "./notice-text";
import { readPlanSnapshot } from "./rules";

/**
 * After a plan is paid for (PAY-05): a receipt to the student, in their
 * language, if they gave an email, and an alert to the client's team. Called
 * once, by whichever road settled the payment first.
 *
 * Never throws: the payment is already recorded, and an email problem must
 * not turn a successful payment into an error for the student. Until the
 * client's email provider is set up, both are written to the server log.
 */
export async function notifyOrderPaid(orderId: string): Promise<void> {
  try {
    const order = await db.order.findUnique({
      where: { id: orderId },
      select: {
        code: true,
        amountPaise: true,
        paidAt: true,
        planSnapshot: true,
        payments: {
          where: { status: "captured" },
          take: 1,
          select: { gatewayPaymentId: true, method: true },
        },
        student: {
          select: { name: true, email: true, preferredLocale: true },
        },
        lead: {
          select: {
            code: true,
            name: true,
            email: true,
            assignedPartner: { select: { name: true, status: true } },
          },
        },
      },
    });
    const payment = order?.payments[0];
    if (!order?.paidAt || !payment) return;

    const plan = readPlanSnapshot(order.planSnapshot);
    const mentor = order.lead.assignedPartner;
    const facts = {
      code: order.code,
      planName: plan?.name ?? "—",
      amountPaise: order.amountPaise,
      paidAt: order.paidAt,
      method: payment.method,
      gatewayPaymentId: payment.gatewayPaymentId,
      studentName:
        order.student.name !== "Student" ? order.student.name : order.lead.name,
      leadCode: order.lead.code,
      mentorName: mentor?.status === "active" ? mentor.name : null,
      dedicatedMentor: plan?.includesDedicatedMentor ?? false,
    };

    const email = order.student.email ?? order.lead.email;
    if (email) {
      const locale =
        routing.locales.find((l) => l === order.student.preferredLocale) ??
        routing.defaultLocale;
      const t = await getTranslations({ locale, namespace: "PaymentEmail" });
      const receipt = receiptEmail(
        facts,
        {
          subject: (v) => t("subject", v),
          greeting: (v) => t("greeting", v),
          thanks: t("thanks"),
          plan: t("plan"),
          amount: t("amount"),
          orderId: t("orderId"),
          paymentId: t("paymentId"),
          paidOn: t("paidOn"),
          mentorAssigned: (v) => t("mentorAssigned", v),
          mentorSoon: t("mentorSoon"),
          dashboard: (v) => t("dashboard", v),
          signOff: t("signOff"),
        },
        {
          locale,
          dashboardUrl: `${siteConfig.url}${localizedPath(locale, "/student/subscription")}`,
        },
      );
      await sendEmail({ to: email, ...receipt });
    }

    const team = (process.env.LEAD_ALERT_EMAIL ?? "")
      .split(",")
      .map((address) => address.trim())
      .filter(Boolean);
    const alert = paymentAlertEmail(
      facts,
      `${siteConfig.url}/admin/leads/${order.lead.code}`,
    );
    if (team.length === 0) {
      console.info(`[payment alert — email not configured]\n${alert.text}`);
    }
    for (const to of team) await sendEmail({ to, ...alert });
  } catch (error) {
    console.error("Payment notices could not be sent.", orderId, error);
  }
}

/**
 * After a refund is made (to the student, in their language, and the team),
 * or after the gateway refuses one (the team only: nothing reached the
 * student). Never throws, like notifyOrderPaid.
 */
export async function notifyRefund(refundId: string): Promise<void> {
  try {
    const refund = await db.refund.findUnique({
      where: { id: refundId },
      select: {
        amountPaise: true,
        status: true,
        method: true,
        reason: true,
        failedReason: true,
        order: {
          select: {
            code: true,
            status: true,
            planSnapshot: true,
            student: {
              select: { name: true, email: true, preferredLocale: true },
            },
            lead: { select: { code: true, name: true, email: true } },
          },
        },
      },
    });
    if (!refund) return;
    const { order } = refund;
    const facts = {
      code: order.code,
      planName: readPlanSnapshot(order.planSnapshot)?.name ?? "—",
      amountPaise: refund.amountPaise,
      online: refund.method === "razorpay" || refund.method === "practice",
      planEnded: order.status === "refunded",
      studentName:
        order.student.name !== "Student" ? order.student.name : order.lead.name,
      leadCode: order.lead.code,
      reason: refund.reason,
      failedReason: refund.status === "failed" ? refund.failedReason : null,
    };

    const email = order.student.email ?? order.lead.email;
    if (email && refund.status !== "failed") {
      const locale =
        routing.locales.find((l) => l === order.student.preferredLocale) ??
        routing.defaultLocale;
      const t = await getTranslations({ locale, namespace: "RefundEmail" });
      await sendEmail({
        to: email,
        ...refundEmail(
          facts,
          {
            subject: (v) => t("subject", v),
            greeting: (v) => t("greeting", v),
            online: (v) => t("online", v),
            offline: (v) => t("offline", v),
            planEnded: t("planEnded"),
            dashboard: (v) => t("dashboard", v),
            signOff: t("signOff"),
          },
          `${siteConfig.url}${localizedPath(locale, "/student/payments")}`,
        ),
      });
    }

    const team = (process.env.LEAD_ALERT_EMAIL ?? "")
      .split(",")
      .map((address) => address.trim())
      .filter(Boolean);
    const alert = refundAlertEmail(
      facts,
      `${siteConfig.url}/admin/leads/${order.lead.code}`,
    );
    if (team.length === 0) {
      console.info(`[refund alert — email not configured]\n${alert.text}`);
    }
    for (const to of team) await sendEmail({ to, ...alert });
  } catch (error) {
    console.error("Refund notices could not be sent.", refundId, error);
  }
}
