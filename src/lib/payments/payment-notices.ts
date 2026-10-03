import "server-only";

import { getTranslations } from "next-intl/server";

import { siteConfig } from "@/config/site";
import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/notifications/email";

import { paymentAlertEmail, receiptEmail } from "./notice-text";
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
