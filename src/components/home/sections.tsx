import {
  ArrowRight,
  BadgeCheck,
  ChevronDown,
  ClipboardList,
  Compass,
  Headset,
  HeartHandshake,
  Landmark,
  Languages,
  MapPinned,
  PhoneCall,
  Quote,
  ScanSearch,
  Search as SearchIcon,
  ShieldCheck,
  Star,
  Target,
  UsersRound,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AdmissionNotice } from "@/components/catalogue/admission-notice";
import { categoryLook } from "@/components/catalogue/category-look";
import { PromoSlider } from "@/components/home/promo-slider";
import { UniversityCard } from "@/components/catalogue/university-card";
import { PlanCard } from "@/components/plans/plan-card";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCourseCatalogue } from "@/lib/catalogue/courses";
import { getHomepageUniversities } from "@/lib/catalogue/universities";
import { cn } from "@/lib/cn";
import {
  getHomepageFaqs,
  getHomepageSectionKeys,
  getHomepageTestimonials,
} from "@/lib/content/homepage";
import { getLivePlans } from "@/lib/content/plans";
import { checkoutAvailable } from "@/lib/payments/availability";
import { faqLd } from "@/lib/seo/json-ld";

/**
 * The homepage below the hero (HOME-01…15). Each section is admin-managed
 * (ADM-07): the client shows, hides and reorders them in Homepage settings.
 * A section that would be empty is left out, so nothing looks unfinished and
 * nothing is invented (TRUST-04).
 *
 * Look (docs/05): generous spacing, a gold accent bar on each heading, soft
 * gradients on alternate sections, icons in tinted tiles, cards that lift on
 * hover, and bold gradient cards for the key actions.
 */

type Tone = "plain" | "soft";

function Section({
  id,
  title,
  subtitle,
  action,
  children,
  tone = "plain",
  centered = false,
}: {
  id: string;
  title?: string;
  subtitle?: string;
  /** A link beside the heading ("View all →"). */
  action?: ReactNode;
  children: ReactNode;
  tone?: Tone;
  centered?: boolean;
}) {
  return (
    <section
      aria-labelledby={title ? `${id}-heading` : undefined}
      data-section={id}
      className={
        tone === "soft"
          ? "bg-linear-to-b from-surface-alt to-white"
          : "bg-white"
      }
    >
      <div className="container-page py-14 sm:py-16">
        {title && (
          <div
            className={cn(
              "flex flex-wrap items-end justify-between gap-4",
              centered && "flex-col items-center text-center",
            )}
          >
            <div className={cn(centered && "mx-auto max-w-2xl")}>
              <span
                aria-hidden="true"
                className={cn(
                  "mb-3 block h-1 w-12 rounded-full bg-linear-to-r from-gold-400 to-gold-500",
                  centered && "mx-auto",
                )}
              />
              <h2
                id={`${id}-heading`}
                className="text-2xl font-bold sm:text-3xl"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="mt-2 max-w-2xl text-gray-600">{subtitle}</p>
              )}
            </div>
            {action}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

function ViewAll({
  href,
  children,
}: {
  href: "/universities" | "/courses" | "/plans";
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-1.5 font-semibold text-primary-700 hover:text-primary-800"
    >
      {children}
      <ArrowRight
        aria-hidden="true"
        className="size-4 transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

async function Search() {
  const t = await getTranslations("Universities");
  return (
    <section data-section="search" className="bg-white">
      <div className="container-page py-10">
        <form
          action="/universities"
          method="get"
          role="search"
          className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-lg"
        >
          <label htmlFor="home-search" className="sr-only">
            {t("searchLabel")}
          </label>
          <SearchIcon
            aria-hidden="true"
            className="ms-2 size-5 shrink-0 text-gray-400"
          />
          <input
            id="home-search"
            type="search"
            name="q"
            placeholder={t("searchPlaceholder")}
            className="min-h-11 w-full rounded-md border-0 bg-transparent px-2 text-base outline-none placeholder:text-gray-400"
          />
          <button
            type="submit"
            className={buttonVariants({ className: "shrink-0 shadow-glow" })}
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
      tone="soft"
      action={
        <ViewAll href="/universities">{t("viewAllUniversities")}</ViewAll>
      }
    >
      <ul className="mt-8 grid gap-5 lg:grid-cols-2">
        {universities.map((university) => (
          <li key={university.slug}>
            <UniversityCard university={university} />
          </li>
        ))}
      </ul>
      <AdmissionNotice className="mt-5 text-xs text-gray-500" />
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
    <Section
      id="popular_courses"
      title={t("popularCoursesTitle")}
      action={<ViewAll href="/courses">{t("viewAllCourses")}</ViewAll>}
    >
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.slice(0, 6).map((category) => {
          const look = categoryLook(category.slug);
          const Icon = look.icon;
          return (
            <li key={category.slug}>
              <Link
                href={`/courses/${category.slug}`}
                className="group flex h-full items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift"
              >
                <span
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-xl",
                    look.tile,
                  )}
                >
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 font-semibold text-ink group-hover:text-primary-700">
                    {category.name}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                    />
                  </span>
                  <span className="mt-1 block text-sm text-gray-600">
                    {category.courses
                      .slice(0, 3)
                      .map((course) => course.name)
                      .join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** The college finder and compare invitations: bold cards that stand out. */
async function Teaser({
  id,
  title,
  body,
  cta,
  href,
  look,
}: {
  id: string;
  title: string;
  body: string;
  cta: string;
  href: "/college-finder" | "/compare";
  look: "gradient" | "light";
}) {
  const Icon = look === "gradient" ? Target : ScanSearch;
  return (
    <section data-section={id} className="bg-white">
      <div className="container-page py-6">
        <div
          className={cn(
            "relative isolate flex flex-col items-start gap-6 overflow-hidden rounded-3xl p-8 sm:flex-row sm:items-center sm:p-10",
            look === "gradient"
              ? "text-white shadow-xl bg-brand"
              : "border border-primary-100 bg-linear-to-br from-primary-50 via-white to-violet-50",
          )}
        >
          {look === "gradient" && (
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-dots"
            />
          )}
          <span
            className={cn(
              "flex size-16 shrink-0 items-center justify-center rounded-2xl",
              look === "gradient"
                ? "bg-white/15 text-gold-300 ring-1 ring-white/25"
                : "bg-primary-700 text-white shadow-glow",
            )}
          >
            <Icon aria-hidden="true" className="size-8" />
          </span>
          <div className="flex-1">
            <h2
              className={cn(
                "text-2xl font-bold",
                look === "gradient" && "text-white",
              )}
            >
              {title}
            </h2>
            <p
              className={cn(
                "mt-2 max-w-2xl",
                look === "gradient" ? "text-primary-100" : "text-gray-600",
              )}
            >
              {body}
            </p>
          </div>
          <Link
            href={href}
            className={buttonVariants({
              variant: look === "gradient" ? "gold" : "primary",
              size: "lg",
              className: cn("shrink-0", look === "light" && "shadow-glow"),
            })}
          >
            {cta}
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

async function HowItWorks() {
  const t = await getTranslations("HomePage");
  const steps = [
    { n: 1, icon: ClipboardList },
    { n: 2, icon: ScanSearch },
    { n: 3, icon: PhoneCall },
  ] as const;
  return (
    <Section id="how_it_works" title={t("howTitle")} tone="soft" centered>
      <div className="relative mt-10">
        {/* The line that joins the steps, behind the icons. */}
        <div
          aria-hidden="true"
          className="absolute top-8 right-[16%] left-[16%] hidden border-t-2 border-dashed border-primary-200 sm:block"
        />
        <ol className="relative grid gap-8 sm:grid-cols-3 sm:gap-6">
          {steps.map(({ n, icon: Icon }) => (
            <li key={n} className="relative text-center">
              <span className="relative mx-auto flex size-16 items-center justify-center rounded-2xl bg-linear-to-br from-primary-600 to-violet-600 text-white shadow-glow">
                <Icon aria-hidden="true" className="size-7" />
                <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-gold-400 text-sm font-bold text-navy-950 ring-4 ring-white">
                  {n}
                </span>
              </span>
              <h3 className="mt-5 text-lg font-semibold text-ink">
                {t(`how${n}Title`)}
              </h3>
              <p className="mx-auto mt-1 max-w-xs text-sm text-gray-600">
                {t(`how${n}Body`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

async function PlansTeaser({ locale }: { locale: string }) {
  const [t, tPlans, plans] = await Promise.all([
    getTranslations("HomePage"),
    getTranslations("Plans"),
    getLivePlans(locale),
  ]);
  if (plans.length === 0) return null;
  return (
    <Section
      id="plans"
      title={t("plansTitle")}
      subtitle={t("plansBody")}
      action={<ViewAll href="/plans">{t("seePlans")}</ViewAll>}
    >
      <ul className="mt-8 grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => (
          <li key={plan.slug}>
            <PlanCard
              plan={plan}
              checkout={checkoutAvailable()}
              labels={{
                mostPopular: tPlans("mostPopular"),
                getStarted: tPlans("getStarted"),
                dedicatedMentor: tPlans("dedicatedMentor"),
              }}
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}

async function WhyChoose() {
  const t = await getTranslations("HomePage");
  const reasons = [
    { n: 1, icon: ShieldCheck, tile: "bg-green-100 text-green-800" },
    { n: 2, icon: Headset, tile: "bg-primary-100 text-primary-700" },
    { n: 3, icon: Languages, tile: "bg-violet-100 text-violet-700" },
    { n: 4, icon: HeartHandshake, tile: "bg-orange-100 text-orange-700" },
  ] as const;
  return (
    <Section id="why_choose" title={t("whyTitle")} tone="soft" centered>
      <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {reasons.map(({ n, icon: Icon, tile }) => (
          <li
            key={n}
            className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs transition duration-200 hover:-translate-y-1 hover:shadow-lift"
          >
            <span
              className={cn(
                "mx-auto flex size-14 items-center justify-center rounded-2xl",
                tile,
              )}
            >
              <Icon aria-hidden="true" className="size-7" />
            </span>
            <h3 className="mt-4 font-semibold text-ink">{t(`why${n}Title`)}</h3>
            <p className="mt-1 text-sm text-gray-600">{t(`why${n}Body`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

async function Testimonials({ locale }: { locale: string }) {
  const [t, tCatalogue, items] = await Promise.all([
    getTranslations("HomePage"),
    getTranslations("Catalogue"),
    getHomepageTestimonials(locale),
  ]);
  if (items.length === 0) return null;
  return (
    <Section id="testimonials" title={t("testimonialsTitle")} centered>
      <ul className="mt-10 grid gap-5 md:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <figure className="relative flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <Quote
                aria-hidden="true"
                className="size-8 text-primary-200"
                fill="currentColor"
              />
              {item.rating !== null && (
                <p
                  role="img"
                  aria-label={tCatalogue("placementStars", {
                    stars: item.rating,
                  })}
                  className="mt-3 flex gap-0.5"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      aria-hidden="true"
                      className={cn(
                        "size-4",
                        star <= item.rating!
                          ? "fill-gold-400 text-gold-400"
                          : "text-gray-300",
                      )}
                    />
                  ))}
                </p>
              )}
              <blockquote className="mt-3 flex-1 text-gray-700">
                “{item.quote}”
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary-600 to-violet-600 font-bold text-white"
                >
                  {item.studentName.charAt(0)}
                </span>
                <span>
                  <span className="block font-semibold text-ink">
                    {item.studentName}
                  </span>
                  {(item.course ?? item.university) && (
                    <span className="text-gray-600">
                      {[item.course, item.university]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </span>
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
    <Section id="faqs" title={t("faqsTitle")} tone="soft" centered>
      <JsonLd data={faqLd(faqs)} />
      <div className="mx-auto mt-10 grid max-w-3xl gap-3">
        {faqs.map((faq) => (
          <details
            key={faq.id}
            className="group rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-xs open:border-primary-200 open:shadow-sm"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown
                aria-hidden="true"
                className="size-5 shrink-0 text-primary-700 transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="mt-3 whitespace-pre-line text-gray-700">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}

/**
 * "Admissions we help with" (from the client's brand banner, rebuilt as real
 * text so it is translated, read by search engines and usable on phones).
 *
 * Five admission types, each opening the matching page. A field's page only
 * exists once it has live courses (src/lib/catalogue/courses.ts), so a card
 * whose field has none yet opens the free counselling form instead: no card
 * ever leads to a missing page. Below them, the client's trust strip.
 */
async function AdmissionTypes({ locale }: { locale: string }) {
  const [t, catalogue] = await Promise.all([
    getTranslations("HomePage"),
    getCourseCatalogue(locale),
  ]);
  const hasPage = new Set(catalogue.map((category) => category.slug));
  const field = (slug: string) =>
    hasPage.has(slug) ? `/courses/${slug}` : null;

  const types = [
    {
      key: "Engineering",
      href: field("engineering"),
      ...categoryLook("engineering"),
    },
    { key: "Medical", href: field("medical"), ...categoryLook("medical") },
    {
      key: "Management",
      href: field("management"),
      ...categoryLook("management"),
    },
    {
      key: "University",
      href: "/universities",
      icon: Landmark,
      tile: "bg-violet-100 text-violet-700",
    },
  ] as const;

  const trust = [
    { n: 1, icon: BadgeCheck },
    { n: 2, icon: UsersRound },
    { n: 3, icon: MapPinned },
    { n: 4, icon: Target },
  ] as const;

  const cardClasses =
    "group flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-primary-200 hover:shadow-lift";

  return (
    <Section
      id="admission_types"
      title={t("admissionsTitle")}
      subtitle={t("admissionsIntro")}
      centered
    >
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
        {types.map(({ key, href, icon: Icon, tile }) => {
          const body = (
            <>
              <span
                className={cn(
                  "flex size-12 items-center justify-center rounded-2xl",
                  tile,
                )}
              >
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <span className="mt-4 font-semibold text-ink">
                {t(`adm${key}Title`)}
              </span>
              <span className="mt-1 flex-1 text-sm text-gray-600">
                {t(`adm${key}Body`)}
              </span>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-700">
                {href ? t("admExplore") : t("admAsk")}
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </>
          );
          return (
            <li key={key}>
              {href ? (
                <Link href={href} className={cardClasses}>
                  {body}
                </Link>
              ) : (
                <a href="#enquire" className={cardClasses}>
                  {body}
                </a>
              )}
            </li>
          );
        })}
        {/* The fifth: counselling itself, the action that matters most. */}
        <li className="col-span-2 md:col-span-1">
          <a
            href="#enquire"
            className="group relative isolate flex h-full flex-col overflow-hidden rounded-2xl p-5 text-white shadow-lg transition duration-200 bg-brand hover:-translate-y-1 hover:shadow-glow"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-dots"
            />
            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15 text-gold-300 ring-1 ring-white/20">
              <Compass aria-hidden="true" className="size-6" />
            </span>
            <span className="mt-4 font-semibold text-white">
              {t("admCounsellingTitle")}
            </span>
            <span className="mt-1 flex-1 text-sm text-primary-100">
              {t("admCounsellingBody")}
            </span>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-gold-300">
              {t("admAsk")}
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </a>
        </li>
      </ul>

      <div className="relative isolate mt-6 overflow-hidden rounded-2xl bg-navy-950 p-5 text-white sm:p-6">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 opacity-90 bg-hero"
        />
        <ul className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {trust.map(({ n, icon: Icon }) => (
            <li key={n} className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-gold-300 ring-1 ring-white/15">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-white">
                  {t(`trust${n}Title`)}
                </span>
                <span className="block text-xs text-primary-100">
                  {t(`trust${n}Body`)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

async function FinalCta() {
  const t = await getTranslations("HomePage");
  return (
    <section
      data-section="final_cta"
      className="relative isolate overflow-hidden text-white bg-brand"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div className="container-page py-16 text-center">
        {/* White: headings are navy by default (globals.css), unreadable on blue. */}
        <h2 className="text-2xl font-bold text-white sm:text-4xl">
          {t("finalTitle")}
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-lg text-primary-100">
          {t("finalBody")}
        </p>
        <p className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href="#enquire"
            className={buttonVariants({ variant: "gold", size: "lg" })}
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
        </p>
      </div>
    </section>
  );
}

/**
 * The visible sections, in the client's order. "hero" and "college_list_form"
 * are the top of the page itself (title and enquiry form), so they are not
 * repeated here. The homepage numbers now sit in the hero (page.tsx).
 */
export async function HomeSections({ locale }: { locale: string }) {
  const [t, keys] = await Promise.all([
    getTranslations("HomePage"),
    getHomepageSectionKeys(),
  ]);

  const render: Record<string, ReactNode> = {
    promo_slider: <PromoSlider key="slider" locale={locale} />,
    admission_types: <AdmissionTypes key="adm" locale={locale} />,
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
        look="gradient"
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
        look="light"
      />
    ),
    how_it_works: <HowItWorks key="how" />,
    plans: <PlansTeaser key="plans" locale={locale} />,
    why_choose: <WhyChoose key="why" />,
    testimonials: <Testimonials key="tm" locale={locale} />,
    faqs: <Faqs key="faqs" locale={locale} />,
    final_cta: <FinalCta key="cta" />,
  };

  return <>{keys.map((key) => render[key] ?? null)}</>;
}
