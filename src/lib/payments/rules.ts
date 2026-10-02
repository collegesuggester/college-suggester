/**
 * Plan checkout rules that need no database (PAY-01…04). Pure, so they are
 * tested on their own and shared by the server and the pages.
 */
import type { LeadStatus } from "@/lib/leads/lead-status";

/** What the student bought, frozen at the moment the order is made. */
export type PlanSnapshot = {
  slug: string;
  tier: string;
  name: string;
  features: string[];
  pricePaise: number;
  includesDedicatedMentor: boolean;
  /** The language the plan was shown in. */
  locale: string;
};

export function planSnapshot(
  plan: Omit<PlanSnapshot, "locale">,
  locale: string,
): PlanSnapshot {
  return {
    slug: plan.slug,
    tier: plan.tier,
    name: plan.name,
    features: [...plan.features],
    pricePaise: plan.pricePaise,
    includesDedicatedMentor: plan.includesDedicatedMentor,
    locale,
  };
}

/** Reads a snapshot back from the database's JSON, or null if it is damaged. */
export function readPlanSnapshot(value: unknown): PlanSnapshot | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.slug !== "string" ||
    typeof v.name !== "string" ||
    typeof v.pricePaise !== "number" ||
    !Array.isArray(v.features)
  ) {
    return null;
  }
  return {
    slug: v.slug,
    tier: typeof v.tier === "string" ? v.tier : "",
    name: v.name,
    features: v.features.filter((f): f is string => typeof f === "string"),
    pricePaise: v.pricePaise,
    includesDedicatedMentor: v.includesDedicatedMentor === true,
    locale: typeof v.locale === "string" ? v.locale : "en",
  };
}

/**
 * Whether paying moves the lead to "Paid" (LEAD-02). A lead already further
 * along (admission in progress or done) keeps its status: buying a second
 * plan must not send it backwards.
 */
export function leadStatusAfterPayment(current: LeadStatus): LeadStatus {
  return current === "admission_processing" || current === "admission_completed"
    ? current
    : "subscription_purchased";
}

/** Whole rupees for display; the database and the gateway use paise. */
export function paiseToRupees(paise: number): number {
  return Math.round(paise / 100);
}

/**
 * "ORD-2026-000045", "ord-2026-45" → "ORD-2026-000045"; anything else → null.
 * Addresses carry the code, so it is checked before it reaches the database.
 */
export function normaliseOrderCode(input: string): string | null {
  const match = /^ORD-(\d{4})-(\d{1,9})$/i.exec(input.trim());
  const [, year, serial] = match ?? [];
  if (!year || !serial) return null;
  return `ORD-${year}-${serial.padStart(6, "0")}`;
}
