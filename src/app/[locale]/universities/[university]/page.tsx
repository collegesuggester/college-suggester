import type { Metadata, Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { UniversityDetailView } from "@/components/catalogue/university-detail";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { JsonLd } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { breadcrumbLd, faqLd, universityLd } from "@/lib/seo/json-ld";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { universityPath } from "@/lib/catalogue/university-paths";
import { getUniversityBySlug } from "@/lib/catalogue/universities";
import { findRedirect } from "@/lib/content/redirects";

/**
 * One university's page (UNI-01). Hidden and unknown universities both return a
 * real 404, so a college the client is still preparing never leaks out through
 * a guessed address. A renamed or archived one redirects instead.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/universities/[university]">): Promise<Metadata> {
  const { locale, university: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const university = await getUniversityBySlug(slug, locale);
  if (!university) return {};

  const path = `/universities/${slug}`;

  return {
    title: university.seoTitle ?? `${university.name}, ${university.location}`,
    description: university.seoDescription ?? university.overviewShort,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function UniversityPage({
  params,
  searchParams,
}: PageProps<"/[locale]/universities/[university]">) {
  const { locale, university: slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const university = await getUniversityBySlug(slug, locale);
  if (!university) {
    // Renamed or archived: send the visitor where the page went, permanently,
    // so old links from Google and WhatsApp keep working (ADM-09).
    const target = await findRedirect(universityPath(slug));
    if (target) permanentRedirect(localizedPath(locale, target) as Route);
    notFound();
  }

  const t = await getTranslations("UniversityPage");
  const base = siteConfig.url.replace(/\/$/, "");
  const here = `${base}${localizedPath(locale, `/universities/${slug}`)}`;

  return (
    <>
      <JsonLd
        data={universityLd({
          name: university.name,
          url: here,
          websiteUrl: university.websiteUrl,
          city: university.city,
          state: university.state,
          address: university.address,
          description: university.overviewShort,
          logoUrl: null,
          foundingYear: university.establishedYear,
        })}
      />
      <JsonLd
        data={breadcrumbLd([
          {
            name: siteConfig.name,
            url: `${base}${localizedPath(locale, "/")}`,
          },
          {
            name: t("universitiesCrumb"),
            url: `${base}${localizedPath(locale, "/universities")}`,
          },
          { name: university.name, url: here },
        ])}
      />
      <JsonLd data={faqLd(university.faqs)} />
      <UniversityDetailView university={university} />

      {/* The inline enquiry form, with this college as its source (UNI-04). */}
      <section
        id="enquire"
        className="scroll-mt-32 border-t border-gray-200 bg-surface-alt"
      >
        <div className="container-page grid gap-6 py-10 lg:grid-cols-[1fr_480px] lg:items-center">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">{t("needHelp")}</h2>
            <p className="mt-2 max-w-md text-gray-600">{t("noticeBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="inquiry"
            sourcePage={`/universities/${slug}`}
            universitySlug={slug}
            searchParams={await searchParams}
          />
        </div>
      </section>
    </>
  );
}
