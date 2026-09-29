"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { type Direction, moveId } from "./content-order";
import { parsePlan, toPaise } from "./plan-schema";

/**
 * Editing the guidance plans (A12, PLAN-01): what each says and costs, which
 * is "most popular", whether it is shown, and their order. The four tiers are
 * fixed. Content editors and admins ("content.write"). Online payment
 * arrives in Phase 2; until then "Get started" makes a plan-interest lead.
 */

export type PlanState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

const NOT_ALLOWED: PlanState = {
  status: "error",
  message: "You can't edit plans.",
};
const GONE: PlanState = {
  status: "error",
  message: "That plan no longer exists. Reload the page.",
};

/** A plan as its form sees it: price in rupees, English text alongside. */
async function planSnapshot(id: string) {
  const row = await db.plan.findUnique({
    where: { id },
    select: {
      pricePaise: true,
      includesDedicatedMentor: true,
      isMostPopular: true,
      visibility: true,
      translations: {
        where: { locale: "en" },
        select: { name: true, tagline: true, features: true, termsText: true },
      },
    },
  });
  if (!row) return null;
  const text = row.translations[0];
  return {
    name: text?.name ?? "a plan",
    visibility: row.visibility,
    values: {
      priceRupees: row.pricePaise / 100,
      includesDedicatedMentor: row.includesDedicatedMentor,
      isMostPopular: row.isMostPopular,
      name: text?.name ?? null,
      tagline: text?.tagline ?? null,
      features: text?.features ?? [],
      termsText: text?.termsText ?? null,
    },
  };
}

function refresh() {
  revalidatePath("/admin/content/plans");
  revalidatePath("/", "layout");
}

export async function savePlan(
  _previous: PlanState,
  formData: FormData,
): Promise<PlanState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const fields: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") fields[key] = value;
  }
  const parsed = parsePlan(fields);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const values = parsed.values;

  const before = await planSnapshot(id);
  if (!before) return GONE;

  await db.$transaction(async (tx) => {
    // "Most popular" belongs to one plan at a time.
    if (values.isMostPopular) {
      await tx.plan.updateMany({
        where: { id: { not: id } },
        data: { isMostPopular: false },
      });
    }
    await tx.plan.update({
      where: { id },
      data: {
        pricePaise: toPaise(values.priceRupees),
        includesDedicatedMentor: values.includesDedicatedMentor,
        isMostPopular: values.isMostPopular,
      },
    });
    await tx.planTranslation.upsert({
      where: { planId_locale: { planId: id, locale: "en" } },
      update: {
        name: values.name,
        tagline: values.tagline,
        features: values.features,
        termsText: values.termsText,
      },
      create: {
        planId: id,
        locale: "en",
        name: values.name,
        tagline: values.tagline,
        features: values.features,
        termsText: values.termsText,
      },
    });
  });

  refresh();
  const changes = changedFields(before.values, {
    priceRupees: values.priceRupees,
    includesDedicatedMentor: values.includesDedicatedMentor,
    isMostPopular: values.isMostPopular,
    name: values.name,
    tagline: values.tagline,
    features: values.features,
    termsText: values.termsText,
  });
  if (Object.keys(changes).length > 0) {
    await audit({
      action: "plan.update",
      entityType: "plan",
      entityId: id,
      entityLabel: values.name,
      summary: `Edited the ${values.name} plan: ${describeFields(changes)}.`,
      changes,
    });
  }
  return { status: "saved", message: "Saved." };
}

export async function setPlanVisible(
  _previous: PlanState,
  formData: FormData,
): Promise<PlanState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const visibility = formData.get("visible") === "true" ? "live" : "hidden";
  const before = await planSnapshot(id);
  const { count } = await db.plan.updateMany({
    where: { id },
    data: { visibility },
  });
  if (count === 0 || !before) return GONE;
  refresh();
  if (before.visibility !== visibility) {
    await audit({
      action: visibility === "live" ? "plan.publish" : "plan.hide",
      entityType: "plan",
      entityId: id,
      entityLabel: before.name,
      summary: `${visibility === "live" ? "Showed" : "Hid"} the ${before.name} plan.`,
    });
  }
  return { status: "saved", message: "Saved." };
}

export async function movePlan(
  _previous: PlanState,
  formData: FormData,
): Promise<PlanState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const rows = await db.plan.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const id = String(formData.get("id") ?? "");
  if (!rows.some((row) => row.id === id)) return GONE;

  const next = moveId(
    rows.map((row) => row.id),
    id,
    (formData.get("direction") === "up" ? "up" : "down") as Direction,
  );
  await db.$transaction(
    next.map((planId, index) =>
      db.plan.update({ where: { id: planId }, data: { sortOrder: index } }),
    ),
  );
  refresh();
  const name = (await planSnapshot(id))?.name ?? "a plan";
  await audit({
    action: "plan.move",
    entityType: "plan",
    entityId: id,
    entityLabel: name,
    summary: `Moved the ${name} plan ${formData.get("direction") === "up" ? "up" : "down"}.`,
  });
  return { status: "saved", message: "Moved." };
}
