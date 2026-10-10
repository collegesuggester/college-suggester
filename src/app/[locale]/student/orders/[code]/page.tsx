import {
  ArrowRight,
  BadgeCheck,
  CircleAlert,
  Download,
  MessageCircle,
  Phone,
  PartyPopper,
  UserRoundCheck,
} from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PracticePay } from "@/components/payments/practice-pay";
import { RazorpayPay } from "@/components/payments/razorpay-pay";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { telHref, whatsAppHref } from "@/lib/contact";
import { db } from "@/lib/db";
import { razorpayKeys } from "@/lib/payments/gateway";
import { getStudentOrder } from "@/lib/payments/orders";
import { normaliseOrderCode, paiseToRupees } from "@/lib/payments/rules";
import { getNonce } from "@/lib/security/nonce";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/student/orders/[code]">): Promise<Metadata> {
  const { code } = await params;
  const t = await getTranslations("Checkout");
  return { title: t("orderTitle", { code: normaliseOrderCode(code) ?? "" }) };
}

/**
 * One order (PAY-01, PAY-03): pay for it while it is open, and once paid, the
 * confirmation — "Welcome to College Suggester!" with the order ID, the plan,
 * the student's Mentor and what happens next. Only the student who made the
 * order can open it; anyone else gets "not found".
 */
export default async function StudentOrderPage({
  params,
  searchParams,
}: PageProps<"/[locale]/student/orders/[code]">) {
  const { locale, code: rawCode } = await params;
  const code = normaliseOrderCode(rawCode);
  const user = await getSignedInUser();
  if (!code || !user) notFound();

  const [t, order] = await Promise.all([
    getTranslations("Checkout"),
    getStudentOrder(code, user.id),
  ]);
  if (!order) notFound();

  const welcome = (await searchParams).welcome === "1";
  const price = formatRupees(paiseToRupees(order.amountPaise));
  const planName = order.plan?.name ?? "—";
  const dateFormat = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  if (order.status === "created") {
    // Razorpay's window needs the key id (public by design) and the order it
    // registered; prefilled details save the student typing them again.
    const razorpay =
      order.gateway === "razorpay" && order.gatewayOrderId
        ? {
            keyId: razorpayKeys()?.keyId ?? null,
            orderId: order.gatewayOrderId,
            student: await db.user.findUnique({
              where: { id: user.id },
              select: { name: true, email: true, phone: true },
            }),
            nonce: await getNonce(),
          }
        : null;

    return (
      <div className="grid gap-6">
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-sm font-medium text-gray-500">
            {t("orderRef", { code: order.code })}
          </p>
          <h1 className="mt-1 text-2xl font-bold">{t("payTitle")}</h1>
          <dl className="mt-5 grid gap-3 rounded-xl bg-surface-alt p-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-gray-500">{t("plan")}</dt>
              <dd className="font-semibold text-ink">{planName}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">{t("amount")}</dt>
              <dd className="text-xl font-bold text-ink">{price}</dd>
            </div>
          </dl>

          {order.lastAttemptFailed && (
            <p
              role="alert"
              className="mt-5 flex gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              {t("paymentFailed")}
            </p>
          )}

          <div className="mt-5">
            {order.gateway === "practice" ? (
              <PracticePay
                code={order.code}
                locale={locale}
                payLabel={t("payNow", { price })}
              />
            ) : razorpay?.keyId ? (
              <RazorpayPay
                code={order.code}
                locale={locale}
                keyId={razorpay.keyId}
                razorpayOrderId={razorpay.orderId}
                amountPaise={order.amountPaise}
                planName={planName}
                prefill={{
                  name: razorpay.student?.name ?? "",
                  email: razorpay.student?.email ?? null,
                  contact: razorpay.student?.phone ?? null,
                }}
                payLabel={t("payNow", { price })}
                nonce={razorpay.nonce}
              />
            ) : (
              <p className="text-gray-600">{t("gatewayUnavailable")}</p>
            )}
          </div>
        </section>
      </div>
    );
  }

  const refundLines = order.refunds.map((refund) => {
    const amount = formatRupees(paiseToRupees(refund.amountPaise));
    return refund.done
      ? t("refundDone", { amount, date: dateFormat.format(refund.at) })
      : t("refundPending", { amount });
  });
  const refundList = refundLines.length > 0 && (
    <ul className="grid gap-1 text-sm text-gray-700">
      {refundLines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );

  // A plain link: the PDF comes from an API route, never a page.
  const receipt = (
    <a
      href={`/api/orders/${order.code}/receipt`}
      className={buttonVariants({ variant: "outline", size: "sm" })}
    >
      <Download aria-hidden="true" className="size-4" />
      {t("downloadReceipt")}
    </a>
  );

  if (order.status === "refunded") {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8">
        <p className="text-sm font-medium text-gray-500">
          {t("orderRef", { code: order.code })}
        </p>
        <h1 className="mt-1 text-2xl font-bold">{planName}</h1>
        <p className="mt-4 font-semibold text-ink">{t("orderRefunded")}</p>
        <div className="mt-2">{refundList}</div>
        <div className="mt-5">{receipt}</div>
      </section>
    );
  }

  if (order.status !== "paid" && order.status !== "partially_refunded") {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8">
        <p className="text-sm font-medium text-gray-500">
          {t("orderRef", { code: order.code })}
        </p>
        <h1 className="mt-1 text-2xl font-bold">{planName}</h1>
        <p className="mt-4 text-gray-700">{t("orderClosed")}</p>
      </section>
    );
  }

  const mentorCall = telHref(order.mentor?.phone);
  const mentorWhatsApp = whatsAppHref(order.mentor?.phone);
  const dedicated = order.plan?.includesDedicatedMentor ?? false;

  return (
    <div className="grid gap-6">
      <section className="relative isolate overflow-hidden rounded-2xl p-6 text-white shadow-xl bg-hero sm:p-8">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <p className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium">
          <BadgeCheck aria-hidden="true" className="size-4 text-gold-300" />
          {t("paymentReceived")}
        </p>
        <h1 className="mt-4 flex items-center gap-2 text-2xl font-bold text-white sm:text-3xl">
          {welcome && (
            <PartyPopper aria-hidden="true" className="size-7 text-gold-300" />
          )}
          {welcome ? t("welcomeTitle") : planName}
        </h1>
        <p className="mt-2 text-primary-100">{t("welcomeIntro")}</p>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="order-heading"
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
        >
          <h2 id="order-heading" className="text-lg font-bold">
            {t("orderDetails")}
          </h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-gray-500">{t("orderId")}</dt>
              <dd className="font-mono font-semibold text-ink">{order.code}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gray-500">{t("plan")}</dt>
              <dd className="text-end font-semibold text-ink">{planName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gray-500">{t("amountPaid")}</dt>
              <dd className="font-semibold text-ink">{price}</dd>
            </div>
            {order.paidAt && (
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">{t("paidOn")}</dt>
                <dd className="font-semibold text-ink">
                  {dateFormat.format(order.paidAt)}
                </dd>
              </div>
            )}
          </dl>
          {refundList && (
            <div className="mt-4 border-t border-gray-100 pt-3">
              <h3 className="text-sm font-semibold text-ink">
                {t("refunded")}
              </h3>
              <div className="mt-1">{refundList}</div>
            </div>
          )}
          <div className="mt-5">{receipt}</div>
        </section>

        <section
          aria-labelledby="mentor-heading"
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-800">
              <UserRoundCheck aria-hidden="true" className="size-5" />
            </span>
            <h2 id="mentor-heading" className="text-lg font-bold">
              {dedicated ? t("dedicatedMentorTitle") : t("mentorTitle")}
            </h2>
          </div>
          {order.mentor ? (
            <>
              <p className="mt-4 text-lg font-semibold text-ink">
                {order.mentor.name}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {mentorCall && (
                  <a
                    href={mentorCall}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <Phone aria-hidden="true" className="size-4" />
                    {t("call")}
                  </a>
                )}
                {mentorWhatsApp && (
                  <a
                    href={mentorWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "whatsapp" })}
                  >
                    <MessageCircle aria-hidden="true" className="size-4" />
                    {t("whatsApp")}
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="mt-4 text-gray-600">{t("mentorSoon")}</p>
          )}
        </section>
      </div>

      <section
        aria-labelledby="next-heading"
        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
      >
        <h2 id="next-heading" className="text-lg font-bold">
          {t("nextStepTitle")}
        </h2>
        <p className="mt-2 text-gray-700">{t("nextStepBody")}</p>
        <Link
          href="/student"
          className={buttonVariants({ variant: "gold", className: "mt-4" })}
        >
          {t("goToDashboard")}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>
    </div>
  );
}
