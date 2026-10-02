import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  ClipboardList,
  HeartHandshake,
  Headset,
  Info,
  Languages,
  PhoneCall,
  ScanSearch,
} from "lucide-react";

import { PageHero } from "@/components/layout/page-hero";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { PlanCard } from "@/components/plans/plan-card";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getLivePlans } from "@/lib/content/plans";
import { checkoutAvailable } from "@/lib/payments/availability";

const PATH = "/plans";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/plans">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Plans" });
  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
  };
}

export default async function PlansPage({
  params,
  searchParams,
}: PageProps<"/[locale]/plans">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [t, tHome, plans] = await Promise.all([
    getTranslations("Plans"),
    getTranslations("HomePage"),
    getLivePlans(locale),
  ]);
  // Reassurance before the prices: the first call is free, in the
  // student's language, with no pressure to buy.
  const reassurance = [
    { icon: Headset, text: tHome("heroPoint1") },
    { icon: Languages, text: tHome("heroPoint3") },
    { icon: HeartHandshake, text: tHome("why4Title") },
  ];
  const steps = [
    { n: 1, icon: ClipboardList },
    { n: 2, icon: ScanSearch },
    { n: 3, icon: PhoneCall },
  ] as const;

  const query = await searchParams;
  const chosenPlan =
    typeof query.plan === "string" &&
    plans.some((plan) => plan.slug === query.plan)
      ? query.plan
      : undefined;

  return (
    <>
      <PageHero title={t("title")} intro={t("metaDescription")} centered>
        <ul className="mt-6 flex flex-wrap justify-center gap-2 pb-6 text-sm">
          {reassurance.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 font-medium backdrop-blur-sm"
            >
              <Icon aria-hidden="true" className="size-4 text-gold-300" />
              {text}
            </li>
          ))}
        </ul>
      </PageHero>

      <div className="container-page -mt-8 pb-12">
        <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <PlanCard
              key={plan.slug}
              plan={plan}
              headingLevel="h2"
              showTerms
              checkout={checkoutAvailable()}
              labels={{
                mostPopular: t("mostPopular"),
                getStarted: t("getStarted"),
                dedicatedMentor: t("dedicatedMentor"),
              }}
            />
          ))}
        </div>

        {/* How choosing a plan works, in three steps. */}
        <section
          aria-labelledby="how-heading"
          className="mt-14 rounded-3xl bg-linear-to-br from-primary-50 via-white to-violet-50 px-6 py-10 sm:px-10"
        >
          <h2
            id="how-heading"
            className="text-center text-2xl font-bold sm:text-3xl"
          >
            {tHome("howTitle")}
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            {steps.map(({ n, icon: Icon }) => (
              <li key={n} className="text-center">
                <span className="relative mx-auto flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-primary-600 to-violet-600 text-white shadow-glow">
                  <Icon aria-hidden="true" className="size-6" />
                  <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-gold-400 text-xs font-bold text-navy-950 ring-4 ring-white">
                    {n}
                  </span>
                </span>
                <h3 className="mt-4 font-semibold text-ink">
                  {tHome(`how${n}Title`)}
                </h3>
                <p className="mx-auto mt-1 max-w-xs text-sm text-gray-600">
                  {tHome(`how${n}Body`)}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Client-mandated compliance box (PLAN-03). */}
        <aside className="mt-10 flex gap-4 rounded-2xl border border-amber-500/60 bg-amber-50 p-5">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-6 shrink-0 text-amber-800"
          />
          <div>
            <h2 className="font-semibold text-amber-800">
              {t("importantInformation")}
            </h2>
            <ul className="mt-2 grid gap-1 text-sm text-gray-700">
              <li>{t("noGuarantee")}</li>
              <li>{t("withoutDonation")}</li>
              <li>{t("feesNote")}</li>
            </ul>
          </div>
        </aside>
      </div>

      <section
        id="enquire"
        className="relative isolate scroll-mt-24 overflow-hidden text-white bg-hero"
      >
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div className="container-page grid gap-8 py-12 lg:grid-cols-[1fr_460px] lg:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              {t("enquireHeading")}
            </h2>
            <span
              aria-hidden="true"
              className="mt-4 block h-1.5 w-20 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
            />
            <p className="mt-4 max-w-md text-primary-100">{t("enquireBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="plan_interest"
            sourcePage={PATH}
            planSlug={chosenPlan}
            searchParams={query}
            className="border-0 border-t-4 border-t-gold-400 shadow-xl"
          />
        </div>
      </section>
    </>
  );
}
