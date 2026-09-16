import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

/**
 * The client's plans (PLAN-01). Prices, names and features all come from the
 * database, because the client wrote their list as an "example structure" and
 * expects to change it.
 */

export type PlanCard = {
  slug: string;
  tier: string;
  /** Rupees — the database stores paise, matching Razorpay. */
  priceRupees: number;
  isMostPopular: boolean;
  includesDedicatedMentor: boolean;
  name: string;
  tagline: string | null;
  features: string[];
  termsText: string | null;
};

export const getLivePlans = cache(
  async (locale: string): Promise<PlanCard[]> => {
    const plans = await db.plan.findMany({
      where: { visibility: "live" },
      orderBy: { sortOrder: "asc" },
      select: {
        slug: true,
        tier: true,
        pricePaise: true,
        isMostPopular: true,
        includesDedicatedMentor: true,
        translations: { where: { locale: { in: [locale, "en"] } } },
      },
    });

    return plans
      .map((plan) => {
        const text =
          plan.translations.find((row) => row.locale === locale) ??
          plan.translations.find((row) => row.locale === "en");

        // A plan with no name in any language can't be shown to anyone.
        if (!text) return null;

        return {
          slug: plan.slug,
          tier: plan.tier,
          priceRupees: Math.round(plan.pricePaise / 100),
          isMostPopular: plan.isMostPopular,
          includesDedicatedMentor: plan.includesDedicatedMentor,
          name: text.name,
          tagline: text.tagline,
          features: text.features,
          termsText: text.termsText,
        };
      })
      .filter((plan) => plan !== null);
  },
);
