import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { HomeSections } from "@/components/home/sections";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { JsonLd } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { getContactDetails } from "@/lib/content/site-settings";
import { organizationLd, websiteLd } from "@/lib/seo/json-ld";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  return {
    alternates: {
      canonical: localizedPath(locale, "/"),
      languages: languageAlternates("/"),
    },
  };
}

/**
 * The homepage, so far: the hero and the enquiry form that earns the leads
 * (HOME-01, HOME-04). The rest of the client's flow — popular universities,
 * courses, the percentage finder, compare, plans, testimonials, FAQs — is
 * built section by section, each one admin-managed (ADM-07).
 */
export default async function HomePage({
  params,
  searchParams,
}: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const [t, contact] = await Promise.all([
    getTranslations("HomePage"),
    getContactDetails(),
  ]);

  return (
    <>
      <div className="bg-surface-alt">
        <JsonLd
          data={organizationLd({
            name: siteConfig.name,
            url: siteConfig.url,
            phone: contact.phone,
            email: contact.email,
            address: contact.address,
          })}
        />
        <JsonLd
          data={websiteLd({ name: siteConfig.name, url: siteConfig.url })}
        />
        <div className="container-page grid gap-8 py-10 lg:grid-cols-2 lg:items-center lg:py-16">
          <div>
            <h1 className="text-3xl font-bold text-balance sm:text-4xl">
              {t("heroTitle")}
            </h1>
            <p className="mt-4 max-w-xl text-lg text-gray-600">
              {t("heroSubtitle")}
            </p>
          </div>

          <div id="enquire" className="scroll-mt-24">
            <EnquirySection
              locale={locale}
              formType="inquiry"
              sourcePage={localizedPath(locale, "/")}
              searchParams={await searchParams}
            />
          </div>
        </div>
      </div>
      <HomeSections locale={locale} />
    </>
  );
}
