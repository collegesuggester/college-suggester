import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";

import { EnquirySection } from "@/components/leads/enquiry-section";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getLandingPage } from "@/lib/content/landing-pages";
import { getContentPage } from "@/lib/content/pages";

/**
 * Pages at the top level of the site. Two kinds share this route:
 *
 * - pages the client writes: About, Contact, Privacy, Terms, Refund,
 *   Disclaimer (docs/03 pages 23–26) — `/privacy-policy`, not
 *   `/pages/privacy-policy`, which is what people and payment gateways expect;
 * - campaign landing pages an ad points at, like `/btech-admission-2026`
 *   (LP-01…03). Their addresses can't collide with the pages above or with the
 *   website's own routes (landing-schema.ts).
 *
 * Anything else inside a language is a real 404 in that language.
 */
async function load(rest: string[], locale: string) {
  // Only single-segment addresses are pages; deeper paths belong to features.
  if (rest.length !== 1) return null;
  const slug = rest[0];
  if (!slug) return null;

  const page = await getContentPage(slug, locale);
  if (page) return { kind: "page" as const, page };

  const landing = await getLandingPage(slug, locale);
  return landing ? { kind: "landing" as const, landing } : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/[...rest]">): Promise<Metadata> {
  const { locale, rest } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const found = await load(rest, locale);
  if (!found) return {};

  if (found.kind === "page") {
    const path = `/${found.page.slug}`;
    return {
      title: found.page.seoTitle ?? found.page.title,
      description: found.page.seoDescription,
      alternates: {
        canonical: localizedPath(locale, path),
        languages: languageAlternates(path),
      },
    };
  }

  const { landing } = found;
  const path = `/${landing.slug}`;
  return {
    title: landing.seoTitle ?? landing.headline,
    description: landing.seoDescription ?? landing.subheadline,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
    // A campaign page the client chose not to index stays out of search.
    ...(landing.isIndexable ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function TopLevelPageRoute({
  params,
  searchParams,
}: PageProps<"/[locale]/[...rest]">) {
  const { locale, rest } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const found = await load(rest, locale);
  if (!found) {
    notFound();
  }

  if (found.kind === "page") {
    const { page } = found;
    return (
      <article className="container-page py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">{page.title}</h1>
        {/*
         * The body is rich text the client wrote in the admin panel. It is
         * sanitised on the way out as well as on the way in — see
         * src/lib/content/sanitise-html.ts.
         */}
        <div
          className="prose-page mt-6 max-w-2xl"
          dangerouslySetInnerHTML={{ __html: page.body }}
        />
      </article>
    );
  }

  const { landing } = found;
  return (
    <div className="bg-surface-alt">
      <div className="container-page grid gap-8 py-10 lg:grid-cols-2 lg:items-start lg:py-14">
        <div>
          <h1 className="text-3xl font-bold text-balance sm:text-4xl">
            {landing.headline}
          </h1>
          {landing.subheadline && (
            <p className="mt-4 max-w-xl text-lg text-gray-600">
              {landing.subheadline}
            </p>
          )}
          {landing.bullets.length > 0 && (
            <ul className="mt-6 grid gap-3">
              {landing.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-700 text-xs font-bold text-white"
                  >
                    ✓
                  </span>
                  <span className="text-gray-800">{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div id="enquire" className="scroll-mt-24">
          {landing.formTitle && (
            <h2 className="mb-3 text-lg font-semibold">{landing.formTitle}</h2>
          )}
          <EnquirySection
            locale={locale}
            formType="landing_page"
            sourcePage={localizedPath(locale, `/${landing.slug}`)}
            landingSlug={landing.slug}
            searchParams={await searchParams}
          />
        </div>
      </div>
    </div>
  );
}
