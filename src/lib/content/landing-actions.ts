"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { parseLanding, slugProblem } from "./landing-schema";

/**
 * Creating and publishing campaign landing pages (LP-01…03). Content editors
 * and admins ("content.write"). A page starts hidden; its address is fixed
 * once created (an ad may already point at it) and can't take a name the
 * website uses for something else.
 */

export type LandingState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

const NOT_ALLOWED: LandingState = {
  status: "error",
  message: "You can't edit landing pages.",
};
const FIX = "Please fix the highlighted fields.";

function fields(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

function dataFrom(values: ReturnType<typeof parseLanding> & { ok: true }) {
  const v = values.values;
  return {
    headline: v.headline,
    subheadline: v.subheadline,
    body: { bullets: v.bullets },
    formTitle: v.formTitle,
    seoTitle: v.seoTitle,
    seoDescription: v.seoDescription,
  };
}

export async function createLandingPage(
  _previous: LandingState,
  formData: FormData,
): Promise<LandingState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const slug = String(formData.get("slug") ?? "")
    .trim()
    .toLowerCase();
  const problem = slugProblem(slug);
  if (problem) {
    return { status: "error", message: FIX, errors: { slug: problem } };
  }
  const parsed = parseLanding(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };

  // Not an address a client-written page already uses.
  const [pageClash, landingClash] = await Promise.all([
    db.page.findUnique({ where: { slug }, select: { id: true } }),
    db.landingPage.findUnique({ where: { slug }, select: { id: true } }),
  ]);
  if (pageClash || landingClash) {
    return {
      status: "error",
      message: FIX,
      errors: { slug: "That address is already used. Choose a different one." },
    };
  }

  await db.landingPage.create({
    data: {
      slug,
      visibility: "hidden",
      isIndexable: parsed.values.isIndexable,
      translations: { create: { locale: "en", ...dataFrom(parsed) } },
    },
  });

  revalidatePath("/admin/content/landing-pages");
  await audit({
    action: "landing_page.create",
    entityType: "landing_page",
    entityId: slug,
    entityLabel: `/${slug}`,
    summary: `Added the landing page /${slug} (hidden).`,
  });
  redirect(`/admin/content/landing-pages/${slug}?created=1`);
}

export async function saveLandingPage(
  _previous: LandingState,
  formData: FormData,
): Promise<LandingState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const slug = String(formData.get("slug") ?? "");
  const page = await db.landingPage.findUnique({
    where: { slug },
    select: {
      id: true,
      isIndexable: true,
      translations: {
        where: { locale: "en" },
        select: {
          headline: true,
          subheadline: true,
          body: true,
          formTitle: true,
          seoTitle: true,
          seoDescription: true,
        },
      },
    },
  });
  if (!page) return { status: "error", message: "That page no longer exists." };

  const parsed = parseLanding(fields(formData));
  if (!parsed.ok)
    return { status: "error", message: FIX, errors: parsed.errors };

  await db.$transaction([
    db.landingPage.update({
      where: { id: page.id },
      data: { isIndexable: parsed.values.isIndexable },
    }),
    db.landingPageTranslation.upsert({
      where: { landingPageId_locale: { landingPageId: page.id, locale: "en" } },
      update: dataFrom(parsed),
      create: { landingPageId: page.id, locale: "en", ...dataFrom(parsed) },
    }),
  ]);

  revalidatePath("/admin/content/landing-pages");
  revalidatePath(`/${slug}`);
  const changes = changedFields(
    { isIndexable: page.isIndexable, ...page.translations[0] },
    { isIndexable: parsed.values.isIndexable, ...dataFrom(parsed) },
  );
  if (Object.keys(changes).length > 0) {
    await audit({
      action: "landing_page.update",
      entityType: "landing_page",
      entityId: slug,
      entityLabel: `/${slug}`,
      summary: `Edited the landing page /${slug}: ${describeFields(changes)}.`,
      changes,
    });
  }
  return { status: "saved", message: "Saved." };
}

export async function setLandingVisible(
  _previous: LandingState,
  formData: FormData,
): Promise<LandingState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const slug = String(formData.get("slug") ?? "");
  const live = formData.get("visible") === "true";
  const { count } = await db.landingPage.updateMany({
    where: { slug },
    data: { visibility: live ? "live" : "hidden" },
  });
  if (count === 0)
    return { status: "error", message: "That page no longer exists." };

  revalidatePath("/admin/content/landing-pages");
  revalidatePath(`/${slug}`);
  revalidatePath("/", "layout");
  await audit({
    action: live ? "landing_page.publish" : "landing_page.hide",
    entityType: "landing_page",
    entityId: slug,
    entityLabel: `/${slug}`,
    summary: live
      ? `Published the landing page /${slug}.`
      : `Hid the landing page /${slug}.`,
  });
  return {
    status: "saved",
    message: live ? "Published. Your ad can point at it now." : "Hidden.",
  };
}
