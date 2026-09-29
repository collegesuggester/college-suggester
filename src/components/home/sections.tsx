import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AdmissionNotice } from "@/components/catalogue/admission-notice";
import { UniversityCard } from "@/components/catalogue/university-card";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCourseCatalogue } from "@/lib/catalogue/courses";
import { formatRupees } from "@/lib/catalogue/format";
import { getHomepageUniversities } from "@/lib/catalogue/universities";
import {
  getHomepageFaqs,
  getHomepageSectionKeys,
  getHomepageTestimonials,
} from "@/lib/content/homepage";
import { getLivePlans } from "@/lib/content/plans";
import { getHomepageStats } from "@/lib/content/site-settings";
import { faqLd } from "@/lib/seo/json-ld";

/**
 * The homepage below the hero (HOME-01…15). Each section is admin-managed
 * (ADM-07): the client shows, hides and reorders them in Homepage settings.
 * A section that would be empty is left out, so nothing looks unfinished and
 * nothing is invented (TRUST-04).
 */

function Section({
  id,
  title,
  children,
  tone = "plain",
}: {
  id: string;
  title?: string;
  children: ReactNode;
  tone?: "plain" | "alt";
}) {
  return (
    <section
      aria-labelledby={title ? `${id}-heading` : undefined}
      data-section={id}
      className={tone === "alt" ? "bg-surface-alt" : "bg-white"}
    >
      <div className="container-page py-10">
        {title && (
          <h2 id={`${id}-heading`} className="text-xl font-bold sm:text-2xl">
            {title}
          </h2>
        )}
        {children}
      </div>
    </section>
  );
}

async function Stats() {
  const stats = await getHomepageStats();
  if (stats.length === 0) return null;
  return (
    <section data-section="stats" className="border-y border-gray-200 bg-white">
      <dl className="container-page grid grid-cols-2 gap-4 py-6 text-center sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dd className="text-2xl font-bold text-primary-700">
              {stat.value}
            </dd>
            <dt className="text-sm text-gray-600">{stat.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

async function Search() {
  const t = await getTranslations("Universities");
  return (
    <section data-section="search" className="bg-white">
      <div className="container-page py-8">
        <form
          action="/universities"
          method="get"
          role="search"
          className="mx-auto flex max-w-2xl gap-2"
        >
          <label htmlFor="home-search" className="sr-only">
            {t("searchLabel")}
          </label>
          <input
            id="home-search"
            type="search"
            name="q"
            placeholder={t("searchPlaceholder")}
            className="min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] focus:border-primary-500"
          />
          <button
            type="submit"
            className={buttonVariants({ className: "shrink-0" })}
          >
            {t("searchLabel")}
          </button>
        </form>
      </div>
    </section>
  );
}

async function PopularUniversities({ locale }: { locale: string }) {
  const [t, universities] = await Promise.all([
    getTranslations("HomePage"),
    getHomepageUniversities(locale),
  ]);
  if (universities.length === 0) return null;
  return (
    <Section
      id="popular_universities"
      title={t("popularUniversitiesTitle")}
      tone="alt"
    >
      <ul className="mt-6 grid gap-4 lg:grid-cols-2">
        {universities.map((university) => (
          <li key={university.slug}>
            <UniversityCard university={university} />
          </li>
        ))}
      </ul>
      <AdmissionNotice className="mt-4 text-xs text-gray-500" />
      <p className="mt-6">
        <Link
          href="/universities"
          className={buttonVariants({ variant: "outline" })}
        >
          {t("viewAllUniversities")}
        </Link>
      </p>
    </Section>
  );
}

async function PopularCourses({ locale }: { locale: string }) {
  const [t, catalogue] = await Promise.all([
    getTranslations("HomePage"),
    getCourseCatalogue(locale),
  ]);
  const categories = catalogue.filter(
    (category) => category.courses.length > 0,
  );
  if (categories.length === 0) return null;
  return (
    <Section id="popular_courses" title={t("popularCoursesTitle")}>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.slice(0, 6).map((category) => (
          <li key={category.slug}>
            <Link
              href={`/courses/${category.slug}`}
              className="block rounded-lg border border-gray-200 bg-white p-4 hover:border-primary-300 hover:bg-primary-50"
            >
              <span className="font-semibold text-ink">{category.name}</span>
              <span className="mt-1 block text-sm text-gray-600">
                {category.courses
                  .slice(0, 3)
                  .map((course) => course.name)
                  .join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6">
        <Link
          href="/courses"
          className={buttonVariants({ variant: "outline" })}
        >
          {t("viewAllCourses")}
        </Link>
      </p>
    </Section>
  );
}

async function Teaser({
  id,
  title,
  body,
  cta,
  href,
}: {
  id: string;
  title: string;
  body: string;
  cta: string;
  href: "/college-finder" | "/compare";
}) {
  return (
    <Section id={id} tone="alt">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        <p className="mt-2 text-gray-600">{body}</p>
        <p className="mt-5">
          <Link href={href} className={buttonVariants()}>
            {cta}
          </Link>
        </p>
      </div>
    </Section>
  );
}

async function HowItWorks() {
  const t = await getTranslations("HomePage");
  const steps = [1, 2, 3] as const;
  return (
    <Section id="how_it_works" title={t("howTitle")}>
      <ol className="mt-6 grid gap-4 sm:grid-cols-3">
        {steps.map((step) => (
          <li
            key={step}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-primary-700 font-bold text-white">
              {step}
            </span>
            <h3 className="mt-3 font-semibold text-ink">
              {t(`how${step}Title`)}
            </h3>
            <p className="mt-1 text-sm text-gray-600">{t(`how${step}Body`)}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

async function PlansTeaser({ locale }: { locale: string }) {
  const [t, plans] = await Promise.all([
    getTranslations("HomePage"),
    getLivePlans(locale),
  ]);
  if (plans.length === 0) return null;
  return (
    <Section id="plans" title={t("plansTitle")} tone="alt">
      <p className="mt-2 max-w-2xl text-gray-600">{t("plansBody")}</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => (
          <li
            key={plan.slug}
            className={`rounded-lg border bg-white p-4 ${
              plan.isMostPopular ? "border-primary-700" : "border-gray-200"
            }`}
          >
            <p className="font-semibold text-ink">{plan.name}</p>
            <p className="mt-1 text-xl font-bold">
              {formatRupees(plan.priceRupees)}
            </p>
            {plan.tagline && (
              <p className="mt-1 text-sm text-gray-600">{plan.tagline}</p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-6">
        <Link href="/plans" className={buttonVariants()}>
          {t("seePlans")}
        </Link>
      </p>
    </Section>
  );
}

async function WhyChoose() {
  const t = await getTranslations("HomePage");
  const reasons = [1, 2, 3, 4] as const;
  return (
    <Section id="why_choose" title={t("whyTitle")}>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {reasons.map((reason) => (
          <li
            key={reason}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >
            <h3 className="font-semibold text-ink">{t(`why${reason}Title`)}</h3>
            <p className="mt-1 text-sm text-gray-600">
              {t(`why${reason}Body`)}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

async function Testimonials({ locale }: { locale: string }) {
  const [t, items] = await Promise.all([
    getTranslations("HomePage"),
    getHomepageTestimonials(locale),
  ]);
  if (items.length === 0) return null;
  return (
    <Section id="testimonials" title={t("testimonialsTitle")} tone="alt">
      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <figure className="h-full rounded-lg border border-gray-200 bg-white p-4">
              <blockquote className="text-gray-700">“{item.quote}”</blockquote>
              <figcaption className="mt-3 text-sm">
                <span className="font-semibold text-ink">
                  {item.studentName}
                </span>
                {(item.course ?? item.university) && (
                  <span className="text-gray-600">
                    {" · "}
                    {[item.course, item.university].filter(Boolean).join(", ")}
                  </span>
                )}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  );
}

async function Faqs({ locale }: { locale: string }) {
  const [t, faqs] = await Promise.all([
    getTranslations("HomePage"),
    getHomepageFaqs(locale),
  ]);
  if (faqs.length === 0) return null;
  return (
    <Section id="faqs" title={t("faqsTitle")}>
      <JsonLd data={faqLd(faqs)} />
      <div className="mt-6 grid gap-2">
        {faqs.map((faq) => (
          <details
            key={faq.id}
            className="rounded-lg border border-gray-200 bg-white p-4 open:shadow-xs"
          >
            <summary className="cursor-pointer font-medium text-ink">
              {faq.question}
            </summary>
            <p className="mt-2 whitespace-pre-line text-gray-700">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}

async function FinalCta() {
  const t = await getTranslations("HomePage");
  return (
    <section data-section="final_cta" className="bg-primary-700 text-white">
      <div className="container-page py-10 text-center">
        {/* White: headings are navy by default (globals.css), unreadable on blue. */}
        <h2 className="text-xl font-bold text-white sm:text-2xl">
          {t("finalTitle")}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-primary-50">
          {t("finalBody")}
        </p>
        <p className="mt-5">
          <a
            href="#enquire"
            className="inline-flex min-h-11 items-center rounded-md bg-white px-5 font-semibold text-primary-700 hover:bg-primary-50"
          >
            {t("finalCta")}
          </a>
        </p>
      </div>
    </section>
  );
}

/**
 * The visible sections, in the client's order. "hero" and "college_list_form"
 * are the top of the page itself (title and enquiry form), so they are not
 * repeated here.
 */
export async function HomeSections({ locale }: { locale: string }) {
  const [t, keys] = await Promise.all([
    getTranslations("HomePage"),
    getHomepageSectionKeys(),
  ]);

  const render: Record<string, ReactNode> = {
    search: <Search key="search" />,
    popular_universities: <PopularUniversities key="pu" locale={locale} />,
    popular_courses: <PopularCourses key="pc" locale={locale} />,
    percentage_finder: (
      <Teaser
        key="pf"
        id="percentage_finder"
        title={t("finderTitle")}
        body={t("finderBody")}
        cta={t("finderCta")}
        href="/college-finder"
      />
    ),
    compare: (
      <Teaser
        key="cmp"
        id="compare"
        title={t("compareTitle")}
        body={t("compareBody")}
        cta={t("compareCta")}
        href="/compare"
      />
    ),
    how_it_works: <HowItWorks key="how" />,
    plans: <PlansTeaser key="plans" locale={locale} />,
    why_choose: <WhyChoose key="why" />,
    testimonials: <Testimonials key="tm" locale={locale} />,
    faqs: <Faqs key="faqs" locale={locale} />,
    final_cta: <FinalCta key="cta" />,
  };

  return (
    <>
      <Stats />
      {keys.map((key) => render[key] ?? null)}
    </>
  );
}
