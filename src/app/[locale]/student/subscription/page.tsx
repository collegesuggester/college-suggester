import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { listStudentSubscriptions } from "@/lib/payments/payment-lists";
import { paiseToRupees } from "@/lib/payments/rules";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("navSubscription") };
}

/**
 * My Subscription (DASH-02): the plans the student has paid for, newest
 * first, with what each includes as it was when they bought it.
 */
export default async function StudentSubscriptionPage({
  params,
}: PageProps<"/[locale]/student/subscription">) {
  const { locale } = await params;
  const user = await getSignedInUser();
  const [t, subscriptions] = await Promise.all([
    getTranslations("Student"),
    user ? listStudentSubscriptions(user.id) : [],
  ]);
  const day = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "long",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("subscriptionTitle")}</h1>
        <p className="mt-1 text-gray-600">{t("subscriptionIntro")}</p>
      </div>

      {subscriptions.length === 0 ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs sm:p-10">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <Sparkles aria-hidden="true" className="size-6" />
          </span>
          <p className="mt-4 text-gray-700">{t("noSubscription")}</p>
          <Link
            href="/plans"
            className={buttonVariants({ variant: "gold", className: "mt-5" })}
          >
            {t("seePlans")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      ) : (
        <ul className="grid gap-4">
          {subscriptions.map((plan) => (
            <li
              key={plan.orderCode}
              className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs"
            >
              <div className="relative isolate flex flex-wrap items-center gap-3 p-5 text-white bg-hero">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 bg-dots"
                />
                <h2 className="text-xl font-bold text-white">
                  {plan.planName}
                </h2>
                <span
                  className={
                    plan.status === "active"
                      ? "rounded-full bg-gold-400 px-2.5 py-0.5 text-xs font-bold text-navy-950"
                      : "rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white"
                  }
                >
                  {t(`subscription_${plan.status}`)}
                </span>
                <span className="ms-auto text-lg font-bold">
                  {formatRupees(paiseToRupees(plan.amountPaise))}
                </span>
              </div>

              <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_240px]">
                <ul className="grid content-start gap-2">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex gap-2 text-sm text-gray-700"
                    >
                      <BadgeCheck
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-green-600"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
                <dl className="grid content-start gap-3 rounded-xl bg-surface-alt p-4 text-sm">
                  <div className="flex items-center gap-2">
                    <CalendarCheck
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary-700"
                    />
                    <dt className="sr-only">{t("startedOn")}</dt>
                    <dd>
                      {t("startedOnDate", { date: day.format(plan.startedAt) })}
                    </dd>
                  </div>
                  {plan.includesDedicatedMentor && (
                    <div className="flex items-center gap-2">
                      <UserRoundCheck
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary-700"
                      />
                      <dt className="sr-only">{t("mentorTitle")}</dt>
                      <dd>{t("dedicatedMentorIncluded")}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-gray-500">{t("orderId")}</dt>
                    <dd>
                      <Link
                        href={`/student/orders/${plan.orderCode}`}
                        className="font-mono font-semibold text-primary-700 hover:underline"
                      >
                        {plan.orderCode}
                      </Link>
                    </dd>
                  </div>
                </dl>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
