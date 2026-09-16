import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { EnquirySection } from "@/components/leads/enquiry-section";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { formatRupees } from "@/lib/catalogue/format";
import { getLivePlans, type PlanCard } from "@/lib/content/plans";

const PATH = "/plans";

/** Tier colours from the mockup (docs/05 §Plan card). */
const TIER_BUTTON = {
  basic: "basic",
  standard: "standard",
  premium: "premium",
  complete: "complete",
} as const;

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

function tierVariant(tier: string) {
  return tier in TIER_BUTTON
    ? TIER_BUTTON[tier as keyof typeof TIER_BUTTON]
    : "primary";
}

function Plan({
  plan,
  labels,
}: {
  plan: PlanCard;
  labels: { mostPopular: string; getStarted: string; dedicatedMentor: string };
}) {
  return (
    <article
      className={`flex flex-col rounded-lg border bg-white p-5 ${
        plan.isMostPopular
          ? "border-primary-700 shadow-sm"
          : "border-gray-200 shadow-xs"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-ink">{plan.name}</h2>
        {plan.isMostPopular && <Badge tone="solid">{labels.mostPopular}</Badge>}
      </div>

      {plan.tagline && (
        <p className="mt-1 text-sm text-gray-600">{plan.tagline}</p>
      )}

      <p className="mt-4 text-2xl font-bold text-ink">
        {formatRupees(plan.priceRupees)}
      </p>

      {plan.includesDedicatedMentor && (
        <p className="mt-2 text-sm font-medium text-violet-700">
          {labels.dedicatedMentor}
        </p>
      )}

      <ul className="mt-4 grid flex-1 gap-2 text-sm">
        {plan.features.map((feature) => (
          <li key={feature} className="flex gap-2 text-gray-700">
            <span aria-hidden="true" className="text-green-700">
              ✓
            </span>
            {feature}
          </li>
        ))}
      </ul>

      {plan.termsText && (
        <p className="mt-4 text-xs text-gray-500">{plan.termsText}</p>
      )}

      <Link
        href={`${PATH}?plan=${plan.slug}#enquire`}
        className={buttonVariants({
          variant: tierVariant(plan.tier),
          block: true,
          className: "mt-5",
        })}
      >
        {/* Phase 1 collects interest; the checkout arrives with payments. */}
        {labels.getStarted}
      </Link>
    </article>
  );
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
      <div className="container-page py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-gray-600">{t("metaDescription")}</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <Plan
              key={plan.slug}
              plan={plan}
              labels={{
                mostPopular: t("mostPopular"),
                getStarted: t("getStarted"),
                dedicatedMentor: t("dedicatedMentor"),
              }}
            />
          ))}
        </div>

        {/* Client-mandated compliance box (PLAN-03). */}
        <aside className="mt-8 rounded-lg border border-amber-500 bg-amber-50 p-4">
          <h2 className="font-semibold text-amber-800">
            {t("importantInformation")}
          </h2>
          <ul className="mt-2 grid gap-1 text-sm text-gray-700">
            <li>{t("noGuarantee")}</li>
            <li>{t("withoutDonation")}</li>
            <li>{t("feesNote")}</li>
          </ul>
        </aside>
      </div>

      <section
        id="enquire"
        className="scroll-mt-24 border-t border-gray-200 bg-surface-alt"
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
