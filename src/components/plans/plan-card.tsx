import {
  BookOpen,
  Check,
  Crown,
  GraduationCap,
  type LucideIcon,
  Star,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatRupees } from "@/lib/catalogue/format";
import { cn } from "@/lib/cn";
import type { PlanCard as PlanData } from "@/lib/content/plans";

/**
 * One guidance plan (docs/05 §Plan card): the tier's colour on the header,
 * icon and button, the price, a ✓ list of what's included and a "Most
 * popular" ribbon. Shared by the homepage and the Plans page, so a plan looks
 * the same wherever a student meets it.
 */

type Tier = "basic" | "standard" | "premium" | "complete";

const TIERS: Record<
  Tier,
  { icon: LucideIcon; header: string; iconBox: string; accent: string }
> = {
  basic: {
    icon: BookOpen,
    header: "bg-green-50 text-green-800",
    iconBox: "bg-green-700 text-white",
    accent: "text-green-700",
  },
  standard: {
    icon: Star,
    header: "bg-primary-50 text-primary-800",
    iconBox: "bg-primary-700 text-white",
    accent: "text-primary-700",
  },
  premium: {
    icon: Crown,
    header: "bg-violet-50 text-violet-800",
    iconBox: "bg-violet-700 text-white",
    accent: "text-violet-700",
  },
  complete: {
    icon: GraduationCap,
    header: "bg-orange-50 text-orange-800",
    iconBox: "bg-orange-700 text-white",
    accent: "text-orange-700",
  },
};

function tierOf(tier: string): Tier {
  return tier in TIERS ? (tier as Tier) : "standard";
}

export function PlanCard({
  plan,
  labels,
  headingLevel = "h3",
  showTerms = false,
  checkout = false,
}: {
  plan: PlanData;
  labels: { mostPopular: string; getStarted: string; dedicatedMentor: string };
  /** h2 on the Plans page, h3 under a homepage section heading. */
  headingLevel?: "h2" | "h3";
  showTerms?: boolean;
  /** Online payment is on: the button starts the checkout (PAY-01). */
  checkout?: boolean;
}) {
  const tier = tierOf(plan.tier);
  const style = TIERS[tier];
  const Icon = style.icon;
  const Heading = headingLevel;

  const popular = plan.isMostPopular;

  return (
    <article
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-2xl border bg-white transition duration-200",
        popular
          ? "z-10 border-primary-600 shadow-glow ring-2 ring-primary-600 lg:-translate-y-2 lg:hover:-translate-y-3"
          : "border-gray-200 shadow-sm hover:-translate-y-1 hover:shadow-lift",
      )}
    >
      {/* Same height on every card, so the prices line up across a row. The
          popular plan gets the brand gradient so it stands out at a glance. */}
      <div
        className={cn(
          "relative flex min-h-24 items-center gap-3 px-5 py-4",
          popular
            ? "bg-linear-to-br from-primary-700 to-violet-600 pe-24 text-white"
            : style.header,
        )}
      >
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl shadow-sm",
            popular
              ? "bg-white/20 text-white ring-1 ring-white/30"
              : style.iconBox,
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <Heading className="font-heading text-base leading-snug font-bold text-current sm:text-lg">
          {plan.name}
        </Heading>
        {popular && (
          <p className="absolute top-3 right-3 rounded-full bg-gold-400 px-2.5 py-0.5 text-xs font-bold text-navy-950 shadow-sm">
            {labels.mostPopular}
          </p>
        )}
      </div>

      <div className="flex flex-1 flex-col px-5 pt-5 pb-6">
        <p className="text-3xl font-bold text-ink">
          {formatRupees(plan.priceRupees)}
        </p>
        {plan.tagline && (
          <p className="mt-1 text-sm text-gray-600">{plan.tagline}</p>
        )}

        {/* The action right under the price: no scrolling past the list. */}
        <Link
          href={
            checkout
              ? `/checkout/${plan.slug}`
              : `/plans?plan=${plan.slug}#enquire`
          }
          className={buttonVariants({
            variant: tier,
            block: true,
            className: cn("mt-4", popular && "shadow-glow"),
          })}
        >
          {/* Without online payment, the button asks for a call back. */}
          {labels.getStarted}
        </Link>

        {plan.includesDedicatedMentor && (
          <p
            className={cn(
              "mt-4 rounded-lg px-3 py-2 text-sm font-semibold",
              style.header,
            )}
          >
            {labels.dedicatedMentor}
          </p>
        )}

        <ul className="mt-4 grid flex-1 content-start gap-2.5 border-t border-gray-100 pt-4 text-sm">
          {plan.features.map((feature) => (
            <li key={feature} className="flex gap-2.5 text-gray-700">
              <span
                className={cn(
                  "mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full",
                  style.iconBox,
                )}
              >
                <Check aria-hidden="true" className="size-3" strokeWidth={3} />
              </span>
              {feature}
            </li>
          ))}
        </ul>

        {showTerms && plan.termsText && (
          <p className="mt-4 text-xs text-gray-500">{plan.termsText}</p>
        )}
      </div>
    </article>
  );
}
