import type { Metadata, Route } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { UniversityDetailView } from "@/components/catalogue/university-detail";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { SaveCollegeButton } from "@/components/students/save-college-button";
import { JsonLd } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { breadcrumbLd, faqLd, universityLd } from "@/lib/seo/json-ld";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { universityPath } from "@/lib/catalogue/university-paths";
import { getUniversityBySlug } from "@/lib/catalogue/universities";
import { findRedirect } from "@/lib/content/redirects";
import { getSignedInUser } from "@/lib/auth/session";
import { studentLoginAvailable } from "@/lib/students/availability";
import { isShortlisted } from "@/lib/students/shortlist";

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
  // Saving needs a student account, so only where students can sign in.
  const user = studentLoginAvailable() ? await getSignedInUser() : null;
  const student = user?.role === "student" ? user : null;
  const saveButton = studentLoginAvailable() && (!user || student) && (
    <SaveCollegeButton
      slug={slug}
      signedIn={student !== null}
      initiallySaved={student ? await isShortlisted(student.id, slug) : false}
    />
  );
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
      <UniversityDetailView
        university={university}
        saveButton={saveButton || undefined}
      />

      {/* The inline enquiry form, with this college as its source (UNI-04). */}
      <section
        id="enquire"
        className="relative isolate scroll-mt-32 overflow-hidden text-white bg-hero"
      >
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div className="container-page grid gap-8 py-12 lg:grid-cols-[1fr_460px] lg:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              {t("needHelp")}
            </h2>
            <span
              aria-hidden="true"
              className="mt-4 block h-1.5 w-20 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
            />
            <p className="mt-4 max-w-md text-primary-100">{t("noticeBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="inquiry"
            sourcePage={`/universities/${slug}`}
            universitySlug={slug}
            searchParams={await searchParams}
            className="border-0 border-t-4 border-t-gold-400 shadow-xl"
          />
        </div>
      </section>
    </>
  );
}
