"use server";

import { revalidatePath } from "next/cache";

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

  const plan = await db.plan.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!plan) return GONE;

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
  return { status: "saved", message: "Saved." };
}

export async function setPlanVisible(
  _previous: PlanState,
  formData: FormData,
): Promise<PlanState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const { count } = await db.plan.updateMany({
    where: { id: String(formData.get("id") ?? "") },
    data: {
      visibility: formData.get("visible") === "true" ? "live" : "hidden",
    },
  });
  if (count === 0) return GONE;
  refresh();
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
  return { status: "saved", message: "Moved." };
}
