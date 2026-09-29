import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Info } from "lucide-react";

import { PageHero } from "@/components/layout/page-hero";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { PlanCard } from "@/components/plans/plan-card";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getLivePlans } from "@/lib/content/plans";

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

  const [t, plans] = await Promise.all([
    getTranslations("Plans"),
    getLivePlans(locale),
  ]);

  const query = await searchParams;
  const chosenPlan =
    typeof query.plan === "string" &&
    plans.some((plan) => plan.slug === query.plan)
      ? query.plan
      : undefined;

  return (
    <>
      <PageHero title={t("title")} intro={t("metaDescription")} centered />

      <div className="container-page -mt-6 pb-12">
        <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <PlanCard
              key={plan.slug}
              plan={plan}
              headingLevel="h2"
              showTerms
              labels={{
                mostPopular: t("mostPopular"),
                getStarted: t("getStarted"),
                dedicatedMentor: t("dedicatedMentor"),
              }}
            />
          ))}
        </div>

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
        className="scroll-mt-24 bg-linear-to-b from-surface-alt to-white"
      >
        <div className="container-page grid gap-6 py-10 lg:grid-cols-[1fr_480px] lg:items-center">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">
              {t("enquireHeading")}
            </h2>
            <p className="mt-2 max-w-md text-gray-600">{t("enquireBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="plan_interest"
            sourcePage={PATH}
            planSlug={chosenPlan}
            searchParams={query}
          />
        </div>
      </section>
    </>
  );
}
