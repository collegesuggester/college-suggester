import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  Cpu,
  Briefcase,
  GraduationCap,
  IndianRupee,
  Landmark,
  MapPin,
  Sparkles,
  Star,
  Stethoscope,
  Wallet,
  Compass,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatRupees } from "@/lib/catalogue/format";
import { countLiveUniversities } from "@/lib/catalogue/universities";
import { cn } from "@/lib/cn";
import { getLivePlans } from "@/lib/content/plans";

import { Carousel } from "./carousel";

/**
 * The homepage's highlights slider, first below the hero: the client's brand
 * banner rebuilt as real, translated slides, each leading to a part of the
 * site. A slide whose page has nothing to show yet (no live plans, fewer than
 * two colleges to compare) is left out. Prices come from the database; no
 * other figure is shown (TRUST-04). The pictures are drawn from icons, so
 * nothing in them is a claim.
 */

const BACKGROUNDS = {
  hero: "bg-hero",
  brand: "bg-brand",
  sky: "bg-linear-to-br from-navy-950 via-primary-800 to-sky-600",
  violet: "bg-linear-to-br from-navy-950 via-indigo-800 to-violet-700",
} as const;

function Slide({
  background,
  eyebrow,
  title,
  body,
  actions,
  visual,
}: {
  background: keyof typeof BACKGROUNDS;
  eyebrow: string;
  title: ReactNode;
  body: string;
  actions: ReactNode;
  visual: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative isolate flex h-full min-h-[25rem] overflow-hidden text-white md:min-h-[26rem]",
        BACKGROUNDS[background],
      )}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div
        aria-hidden="true"
        className="absolute -top-24 -right-16 -z-10 size-80 rounded-full bg-gold-400/15 blur-3xl"
      />
      <div className="grid w-full items-center gap-8 px-6 pt-10 pb-24 sm:px-10 md:grid-cols-[1.15fr_1fr] lg:px-14 lg:pt-12">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium text-gold-300 backdrop-blur-sm">
            <Sparkles aria-hidden="true" className="size-4" />
            {eyebrow}
          </p>
          {/* White: headings are navy by default (globals.css). */}
          <h2 className="mt-4 text-3xl leading-tight font-bold text-balance text-white sm:text-4xl">
            {title}
          </h2>
          <p className="mt-4 text-base text-primary-100 sm:text-lg">{body}</p>
          <div className="mt-7 flex flex-wrap gap-3">{actions}</div>
        </div>
        <div className="hidden justify-center md:flex">{visual}</div>
      </div>
    </div>
  );
}

function Gold({ children }: { children: ReactNode }) {
  return <span className="text-gradient-gold">{children}</span>;
}

/** Five admission types around a cap, floating gently (decorative). */
function AdmissionsRing() {
  const icons: { icon: LucideIcon; tile: string }[] = [
    { icon: Cpu, tile: "bg-primary-100 text-primary-700" },
    { icon: Stethoscope, tile: "bg-red-100 text-red-700" },
    { icon: Briefcase, tile: "bg-amber-100 text-amber-800" },
    { icon: Landmark, tile: "bg-violet-100 text-violet-700" },
    { icon: Compass, tile: "bg-green-100 text-green-800" },
  ];
  return (
    <div aria-hidden="true" className="relative size-72 lg:size-80">
      <div className="absolute inset-6 rounded-full border border-dashed border-white/25" />
      <div className="absolute inset-0 m-auto flex size-28 items-center justify-center rounded-full bg-linear-to-br from-gold-300 to-gold-500 text-navy-950 shadow-xl ring-8 ring-white/10">
        <GraduationCap className="size-14" />
      </div>
      {icons.map(({ icon: Icon, tile }, position) => {
        const angle = ((-90 + position * 72) * Math.PI) / 180;
        return (
          <span
            key={position}
            className="absolute flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl bg-white shadow-xl"
            style={{
              left: `${50 + 42 * Math.cos(angle)}%`,
              top: `${50 + 42 * Math.sin(angle)}%`,
            }}
          >
            <span
              className={cn(
                "flex size-11 animate-float items-center justify-center rounded-xl",
                tile,
              )}
              style={{ animationDelay: `${position * -1.2}s` }}
            >
              <Icon className="size-6" />
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** A percentage dial and what the finder matches on (decorative). */
function FinderDial({
  dialLabel,
  chips,
}: {
  dialLabel: string;
  chips: { icon: LucideIcon; text: string }[];
}) {
  return (
    <div aria-hidden="true" className="flex items-center gap-6">
      <div className="relative size-48 shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke="rgb(255 255 255 / 0.15)"
            strokeWidth="12"
          />
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke="url(#finder-gold)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="314"
            strokeDashoffset="70"
          />
          <defs>
            <linearGradient id="finder-gold" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-heading text-5xl font-bold text-white">%</span>
          <span className="mt-1 text-xs font-medium text-primary-100">
            {dialLabel}
          </span>
        </div>
      </div>
      <ul className="grid gap-3">
        {chips.map(({ icon: Icon, text }) => (
          <li
            key={text}
            className="flex animate-float items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-ink shadow-xl"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-green-100 text-green-800">
              <Icon className="size-4" />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Three colleges side by side (decorative). */
function CompareColumns() {
  const rows: LucideIcon[] = [MapPin, IndianRupee, Briefcase, BookOpen];
  return (
    <div aria-hidden="true" className="relative flex items-end gap-3">
      {["A", "B", "C"].map((letter, position) => (
        <div
          key={letter}
          className={cn(
            "w-32 rounded-2xl bg-white p-3 shadow-xl lg:w-36",
            position === 1 && "-translate-y-4 ring-4 ring-gold-400/70",
          )}
        >
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary-100 font-heading text-sm font-bold text-primary-700">
              {letter}
            </span>
            <span className="h-2 flex-1 rounded-full bg-gray-200" />
          </div>
          <ul className="mt-3 grid gap-2.5">
            {rows.map((Icon, row) => (
              <li key={row} className="flex items-center gap-2">
                <Icon className="size-3.5 text-gray-400" />
                <span
                  className="h-1.5 rounded-full bg-gray-100"
                  style={{
                    width: `${45 + ((row * 17 + position * 23) % 45)}%`,
                  }}
                />
              </li>
            ))}
          </ul>
          {position === 1 && (
            <div className="mt-3 flex gap-0.5 text-gold-500">
              {[0, 1, 2, 3, 4].map((star) => (
                <Star key={star} className="size-3 fill-current" />
              ))}
            </div>
          )}
        </div>
      ))}
      <span className="absolute top-1/2 left-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gold-400 font-heading text-sm font-bold text-navy-950 shadow-lg ring-4 ring-white/20">
        VS
      </span>
    </div>
  );
}

/** The client's live plans: real names and prices from the database. */
function PlanStack({
  plans,
  popularLabel,
}: {
  plans: { slug: string; name: string; price: string; popular: boolean }[];
  popularLabel: string;
}) {
  return (
    <ul className="grid w-full max-w-sm gap-3">
      {plans.map((plan, position) => (
        <li
          key={plan.slug}
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-ink shadow-xl",
            plan.popular && "ring-4 ring-gold-400/70",
          )}
          style={{ marginInlineStart: `${position * 0.75}rem` }}
        >
          <span className="flex items-center gap-2 font-semibold">
            <CircleCheck
              aria-hidden="true"
              className="size-5 shrink-0 text-green-700"
            />
            {plan.name}
            {plan.popular && (
              <span className="rounded-full bg-gold-400 px-2 py-0.5 text-[11px] font-bold text-navy-950">
                {popularLabel}
              </span>
            )}
          </span>
          <span className="font-heading font-bold tabular-nums">
            {plan.price}
          </span>
        </li>
      ))}
    </ul>
  );
}

export async function PromoSlider({ locale }: { locale: string }) {
  const [t, tPlans, plans, listed] = await Promise.all([
    getTranslations("HomePage"),
    getTranslations("Plans"),
    getLivePlans(locale),
    countLiveUniversities(),
  ]);

  const primary = buttonVariants({
    variant: "gold",
    size: "lg",
    className: "rounded-xl",
  });
  const secondary = buttonVariants({
    variant: "glass",
    size: "lg",
    className: "rounded-xl",
  });
  const arrow = <ArrowRight aria-hidden="true" className="size-5" />;

  const slides: ReactNode[] = [
    <Slide
      key="brand"
      background="hero"
      eyebrow={t("slide1Eyebrow")}
      title={
        <>
          {t("slide1TitleA")} <Gold>{t("slide1TitleB")}</Gold>
        </>
      }
      body={t("slide1Body")}
      actions={
        <>
          <a href="#enquire" className={primary}>
            {t("admAsk")}
            {arrow}
          </a>
          <Link href="/universities" className={secondary}>
            {t("heroExplore")}
          </Link>
        </>
      }
      visual={<AdmissionsRing />}
    />,
    <Slide
      key="finder"
      background="sky"
      eyebrow={t("slide2Eyebrow")}
      title={
        <>
          {t("slide2TitleA")} <Gold>{t("slide2TitleB")}</Gold>
        </>
      }
      body={t("slide2Body")}
      actions={
        <Link href="/college-finder" className={primary}>
          {t("slide2Cta")}
          {arrow}
        </Link>
      }
      visual={
        <FinderDial
          dialLabel={t("slide2Dial")}
          chips={[
            { icon: CircleCheck, text: t("slide2ChipMarks") },
            { icon: MapPin, text: t("slide2ChipCity") },
            { icon: Wallet, text: t("slide2ChipBudget") },
          ]}
        />
      }
    />,
  ];

  if (listed >= 2) {
    slides.push(
      <Slide
        key="compare"
        background="violet"
        eyebrow={t("slide3Eyebrow")}
        title={
          <>
            {t("slide3TitleA")} <Gold>{t("slide3TitleB")}</Gold>
          </>
        }
        body={t("slide3Body")}
        actions={
          <Link href="/compare" className={primary}>
            {t("slide3Cta")}
            {arrow}
          </Link>
        }
        visual={<CompareColumns />}
      />,
    );
  }

  if (plans.length > 0) {
    const from = formatRupees(
      Math.min(...plans.map((plan) => plan.priceRupees)),
    );
    slides.push(
      <Slide
        key="plans"
        background="brand"
        eyebrow={t("slide4Eyebrow")}
        title={
          <>
            {t("slide4TitleA")}{" "}
            <Gold>{t("slide4TitleB", { price: from })}</Gold>
          </>
        }
        body={t("slide4Body")}
        actions={
          <Link href="/plans" className={primary}>
            {t("slide4Cta")}
            {arrow}
          </Link>
        }
        visual={
          <PlanStack
            popularLabel={tPlans("mostPopular")}
            plans={plans.slice(0, 4).map((plan) => ({
              slug: plan.slug,
              name: plan.name,
              price: formatRupees(plan.priceRupees),
              popular: plan.isMostPopular,
            }))}
          />
        }
      />,
    );
  }

  const total = slides.length;
  return (
    // The slider is the labelled region itself (Carousel), so no second one.
    <div data-section="promo_slider" className="bg-white">
      {/* As wide as the hero above it. */}
      <div className="mx-auto w-full max-w-[88rem] px-4 pt-10 sm:px-6 sm:pt-12 lg:px-10">
        <div className="rounded-3xl shadow-xl shadow-navy-950/15">
          <Carousel
            label={t("sliderLabel")}
            slideLabels={slides.map((_, position) =>
              t("sliderSlide", { n: position + 1, total }),
            )}
            dotLabels={slides.map((_, position) =>
              t("sliderGoTo", { n: position + 1 }),
            )}
            controls={{
              previous: t("sliderPrev"),
              next: t("sliderNext"),
              pause: t("sliderPause"),
              play: t("sliderPlay"),
            }}
          >
            {slides}
          </Carousel>
        </div>
      </div>
    </div>
  );
}
