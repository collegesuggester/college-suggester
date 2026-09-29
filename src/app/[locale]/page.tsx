import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ArrowRight, CircleCheck, GraduationCap, Sparkles } from "lucide-react";
import Image from "next/image";

import { HomeSections } from "@/components/home/sections";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { countLiveUniversities } from "@/lib/catalogue/universities";
import {
  getContactDetails,
  getHomepageStats,
} from "@/lib/content/site-settings";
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
 * The homepage: the hero with the enquiry form that earns the leads (HOME-01,
 * HOME-04), then the client's sections, each admin-managed (ADM-07).
 *
 * The hero is the brand gradient (navy into the logo's blue, gold accents),
 * the student photo on large screens (public/images/hero-student.jpg, see
 * docs/brand/IMAGE-CREDITS.md) and the form in a white card, so the one
 * action that matters stands out.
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
  const [t, contact, stats, listed] = await Promise.all([
    getTranslations("HomePage"),
    getContactDetails(),
    getHomepageStats(),
    countLiveUniversities(),
  ]);
  const points = [t("heroPoint1"), t("heroPoint2"), t("heroPoint3")];

  return (
    <>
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

      <section className="relative isolate overflow-hidden text-white bg-hero">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_440px] lg:items-center lg:py-16 xl:grid-cols-[1fr_300px_420px] xl:gap-8">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-gold-300 backdrop-blur-sm">
              <Sparkles aria-hidden="true" className="size-4" />
              {t("heroEyebrow")}
            </p>
            <h1 className="mt-5 text-4xl leading-tight font-bold text-white sm:text-5xl">
              {t("heroTitle")}
            </h1>
            <span
              aria-hidden="true"
              className="mt-5 block h-1.5 w-24 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
            />
            <p className="mt-5 max-w-xl text-lg text-primary-100">
              {t("heroSubtitle")}
            </p>

            <ul className="mt-6 grid gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-1">
              {points.map((point) => (
                <li
                  key={point}
                  className="flex items-center gap-2 text-sm font-medium text-white"
                >
                  <CircleCheck
                    aria-hidden="true"
                    className="size-5 shrink-0 text-gold-400"
                  />
                  {point}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-3">
              {/* Large screens show the form beside this, so it's for phones. */}
              <a
                href="#enquire"
                className={buttonVariants({
                  variant: "gold",
                  size: "lg",
                  className: "lg:hidden",
                })}
              >
                {t("finalCta")}
                <ArrowRight aria-hidden="true" className="size-5" />
              </a>
              <Link
                href="/universities"
                className={buttonVariants({ variant: "glass", size: "lg" })}
              >
                {t("heroExplore")}
              </Link>
            </div>

            {/* Only the numbers the client has entered (TRUST-04). */}
            {stats.length > 0 && (
              <dl className="mt-10 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 backdrop-blur-sm"
                  >
                    <dd className="text-xl font-bold text-white">
                      {stat.value}
                    </dd>
                    <dt className="text-xs text-primary-100">{stat.label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {/* The photo: large screens only, where there is room beside the form. */}
          <div className="relative hidden xl:block">
            <div
              aria-hidden="true"
              className="absolute -inset-3 -z-10 rounded-4xl bg-linear-to-br from-gold-400/60 via-primary-400/30 to-violet-500/50 blur-xl"
            />
            <Image
              src="/images/hero-student.jpg"
              alt=""
              width={880}
              height={1100}
              priority
              sizes="(min-width: 1280px) 300px, 1px"
              className="aspect-4/5 w-full rounded-[1.75rem] object-cover shadow-xl ring-1 ring-white/20"
            />
            {listed > 0 && (
              <p className="absolute -bottom-4 -left-6 flex animate-float items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-ink shadow-xl">
                <span className="flex size-8 items-center justify-center rounded-full bg-primary-100 text-primary-700">
                  <GraduationCap aria-hidden="true" className="size-5" />
                </span>
                {t("heroListed", { count: listed })}
              </p>
            )}
          </div>

          <div id="enquire" className="relative scroll-mt-24">
            <div
              aria-hidden="true"
              className="absolute -inset-2 -z-10 rounded-3xl bg-gold-400/25 blur-2xl"
            />
            <EnquirySection
              locale={locale}
              formType="inquiry"
              sourcePage={localizedPath(locale, "/")}
              searchParams={await searchParams}
              className="border-0 border-t-4 border-t-gold-400 shadow-xl"
            />
          </div>
        </div>
      </section>
      <HomeSections locale={locale} />
    </>
  );
}
