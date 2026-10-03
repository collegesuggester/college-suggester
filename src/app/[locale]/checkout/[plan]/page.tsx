import { BadgeCheck, Check, ShieldCheck, UserRoundCheck } from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { CheckoutForm } from "@/components/payments/checkout-form";
import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/contact";
import { getLivePlans } from "@/lib/content/plans";
import { db } from "@/lib/db";
import { getLeadFormConsentText } from "@/lib/leads/consent";
import { checkoutAvailable } from "@/lib/payments/availability";
import { readPartnerRef } from "@/lib/payments/partner-link";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/checkout/[plan]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Checkout" });
  // A checkout is personal: nothing here for search engines.
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Buying a plan (PAY-01): Plan → verify the mobile number → your details →
 * payment → confirmation. A visitor who isn't signed in as a student is sent
 * to the OTP sign-in first and comes straight back here.
 */
export default async function CheckoutPage({
  params,
  searchParams,
}: PageProps<"/[locale]/checkout/[plan]">) {
  const { locale, plan: slug } = await params;
  // A partner's payment link: ?ref=PT-007 (see lib/payments/partner-link.ts).
  const partnerRef = readPartnerRef((await searchParams).ref);
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  // Online payment switched off: the plan's enquiry form instead.
  if (!checkoutAvailable()) {
    redirect(
      `${localizedPath(locale, "/plans")}?plan=${slug}#enquire` as Route,
    );
  }

  const plans = await getLivePlans(locale);
  const plan = plans.find((p) => p.slug === slug);
  if (!plan) notFound();

  const user = await getSignedInUser();
  if (user?.role !== "student") {
    redirect(
      `${localizedPath(locale, "/login/student")}?next=${encodeURIComponent(
        `/checkout/${plan.slug}${partnerRef ? `?ref=${partnerRef}` : ""}`,
      )}` as Route,
    );
  }

  const [t, account, lead, consentText] = await Promise.all([
    getTranslations("Checkout"),
    db.user.findUnique({
      where: { id: user.id },
      select: { name: true, phone: true, email: true },
    }),
    db.lead.findFirst({
      where: { studentUserId: user.id },
      select: {
        name: true,
        email: true,
        classQualification: true,
        preferredCourseText: true,
        preferredCityText: true,
      },
    }),
    getLeadFormConsentText(locale),
  ]);
  // No consent wording means the seed hasn't run: never collect details then.
  if (!account?.phone || !consentText) notFound();

  const steps = [
    { label: t("stepPlan"), done: true },
    { label: t("stepVerify"), done: true },
    { label: t("stepDetails"), current: true },
    { label: t("stepPay") },
  ];

  return (
    <section className="relative isolate overflow-hidden bg-hero">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div className="container-page py-10 sm:py-14">
        <h1 className="text-center text-3xl font-bold text-white sm:text-4xl">
          {t("title")}
        </h1>

        <ol className="mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-x-2 gap-y-2 text-sm">
          {steps.map((step, index) => (
            <li
              key={step.label}
              aria-current={step.current ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium",
                step.done && "bg-white/15 text-white",
                step.current && "bg-gold-400 text-navy-950",
                !step.done && !step.current && "bg-white/5 text-white/70",
              )}
            >
              {step.done ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <span aria-hidden="true">{index + 1}.</span>
              )}
              {step.label}
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="rounded-2xl bg-white p-6 shadow-xl sm:p-8">
            <h2 className="text-xl font-bold">{t("detailsTitle")}</h2>
            <p className="mt-1 text-gray-600">{t("detailsIntro")}</p>
            <div className="mt-6">
              <CheckoutForm
                locale={locale}
                planSlug={plan.slug}
                priceRupees={plan.priceRupees}
                phone={formatPhone(account.phone) ?? account.phone}
                consentText={consentText}
                partnerRef={partnerRef}
                values={{
                  name:
                    account.name !== "Student"
                      ? account.name
                      : (lead?.name ?? ""),
                  email: account.email ?? lead?.email ?? "",
                  classQualification: lead?.classQualification ?? "",
                  courseText: lead?.preferredCourseText ?? "",
                  cityText: lead?.preferredCityText ?? "",
                }}
              />
            </div>
          </div>

          <aside
            aria-labelledby="summary-heading"
            className="rounded-2xl border-t-4 border-t-gold-400 bg-white p-6 shadow-xl lg:sticky lg:top-24"
          >
            <p className="text-sm font-medium text-gray-500">{t("yourPlan")}</p>
            <h2 id="summary-heading" className="mt-1 text-2xl font-bold">
              {plan.name}
            </h2>
            <p className="mt-2 text-3xl font-bold text-ink">
              {formatRupees(plan.priceRupees)}
            </p>
            <p className="text-sm text-gray-500">{t("oneTimePayment")}</p>

            {plan.includesDedicatedMentor && (
              <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-gold-400 px-3 py-1 text-sm font-semibold text-navy-950">
                <UserRoundCheck aria-hidden="true" className="size-4" />
                {t("dedicatedMentor")}
              </p>
            )}

            <ul className="mt-5 grid gap-2.5 border-t border-gray-100 pt-5">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2 text-sm text-gray-700">
                  <BadgeCheck
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-green-600"
                  />
                  {feature}
                </li>
              ))}
            </ul>

            {plan.termsText && (
              <p className="mt-5 rounded-xl bg-surface-alt p-3 text-xs text-gray-600">
                {plan.termsText}
              </p>
            )}

            <p className="mt-5 flex items-center gap-2 text-sm text-gray-600">
              <ShieldCheck
                aria-hidden="true"
                className="size-5 shrink-0 text-green-600"
              />
              {t("securePayment")}
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
