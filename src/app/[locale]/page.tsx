import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  ArrowRight,
  CircleCheck,
  GraduationCap,
  Languages,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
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
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return {
    // The brand, then what the site is for: what a search result shows.
    title: { absolute: t("homeTitle") },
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
  // Around the photo, each drifting a little out of step with the others.
  const heroChips = [
    {
      icon: CircleCheck,
      text: points[0],
      place: "top-10 -right-6",
      delay: "0s",
    },
    {
      icon: ShieldCheck,
      text: points[1],
      place: "top-[46%] -left-6",
      delay: "-2s",
    },
    {
      icon: Languages,
      text: points[2],
      place: "bottom-24 -right-6",
      delay: "-4s",
    },
  ];

  return (
    <>
      <JsonLd
        data={organizationLd({
          name: siteConfig.name,
          url: siteConfig.url,
          phone: contact.phone,
          email: contact.email,
          address: contact.address,
          logoUrl: new URL(siteConfig.logo.path, siteConfig.url).toString(),
          alternateNames: siteConfig.alternateNames,
        })}
      />
      <JsonLd
        data={websiteLd({
          name: siteConfig.name,
          url: siteConfig.url,
          alternateNames: siteConfig.alternateNames,
        })}
      />

      <section className="relative isolate overflow-hidden text-white bg-hero">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        {/* Soft light drifting slowly behind the content (still for reduced motion). */}
        <div
          aria-hidden="true"
          className="absolute top-1/4 -left-48 -z-10 size-[34rem] rounded-full bg-primary-500/25 blur-3xl motion-safe:animate-float"
        />
        <div
          aria-hidden="true"
          className="absolute -top-40 right-1/4 -z-10 size-[30rem] rounded-full bg-gold-400/10 blur-3xl"
        />
        {/* Wider than the page container, so the hero fills a large screen. */}
        <div className="mx-auto grid w-full max-w-[88rem] gap-10 px-4 pt-12 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_27rem] lg:items-center lg:gap-12 lg:px-10 lg:pt-16 lg:pb-14 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_27rem]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-gold-300 backdrop-blur-sm">
              <Sparkles aria-hidden="true" className="size-4" />
              {t("heroEyebrow")}
            </p>
            <h1 className="mt-5 text-4xl leading-[1.08] font-bold text-white sm:text-5xl 2xl:text-6xl">
              {t("heroTitle")}
            </h1>
            <span
              aria-hidden="true"
              className="mt-6 block h-1.5 w-24 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
            />
            <p className="mt-6 max-w-xl text-lg text-primary-100 xl:text-xl">
              {t("heroSubtitle")}
            </p>

            {/* Large screens show these as cards around the photo instead. */}
            <ul className="mt-6 grid gap-2 sm:grid-cols-3 sm:gap-3 xl:hidden">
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

          {/* The photo with the promises floating around it: large screens. */}
          <div className="relative hidden xl:flex xl:justify-center">
            <div className="relative w-full max-w-[22rem]">
              <div
                aria-hidden="true"
                className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-linear-to-br from-gold-400/60 via-primary-400/30 to-violet-500/50 blur-2xl"
              />
              <Image
                src="/images/hero-student.jpg"
                alt=""
                width={880}
                height={1100}
                priority
                sizes="(min-width: 1280px) 352px, 1px"
                className="aspect-4/5 w-full rounded-[2rem] object-cover shadow-2xl ring-1 ring-white/20"
              />
              {/* The same three promises as the list above, so hidden from
                  screen readers here (they read the list). */}
              <ul aria-hidden="true">
                {heroChips.map(({ icon: Icon, text, place, delay }) => (
                  <li
                    key={text}
                    className={`absolute flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold whitespace-nowrap text-ink shadow-xl motion-safe:animate-float ${place}`}
                    style={{ animationDelay: delay }}
                  >
                    <span className="flex size-7 items-center justify-center rounded-lg bg-green-100 text-green-800">
                      <Icon className="size-4" />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
              {listed > 0 && (
                <p className="absolute -bottom-5 -left-8 flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-ink shadow-xl motion-safe:animate-float">
                  <span className="flex size-8 items-center justify-center rounded-full bg-primary-100 text-primary-700">
                    <GraduationCap aria-hidden="true" className="size-5" />
                  </span>
                  {t("heroListed", { count: listed })}
                </p>
              )}
            </div>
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
