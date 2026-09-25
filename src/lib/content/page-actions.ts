"use server";

import { revalidatePath } from "next/cache";

import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { pageLiveBlocker, parsePage } from "./page-schema";
import { sanitisePageBody } from "./sanitise-html";

/**
 * Writing and publishing the client's pages: About, Contact, Terms, Privacy,
 * Refund, Disclaimer (A15). Content editors and admins ("content.write").
 * A page stays hidden until it is published, and can't be published empty.
 */

export type PageState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

const NOT_ALLOWED: PageState = {
  status: "error",
  message: "You can't edit pages.",
};

function fields(formData: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

function refresh(slug: string) {
  revalidatePath("/admin/content/pages");
  revalidatePath(`/admin/content/pages/${slug}`);
  // The public page, its footer link and the sitemap.
  revalidatePath("/", "layout");
}

export async function savePage(
  _previous: PageState,
  formData: FormData,
): Promise<PageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const slug = String(formData.get("slug") ?? "");
  const page = await db.page.findUnique({
    where: { slug },
    select: { id: true, visibility: true },
  });
  if (!page) return { status: "error", message: "That page no longer exists." };

  const parsed = parsePage(fields(formData));
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const values = parsed.values;
  const body = sanitisePageBody(values.body);

  // A published page keeps its words: an edit can't quietly empty it.
  if (page.visibility === "live") {
    const blocker = pageLiveBlocker(body);
    if (blocker) {
      return {
        status: "error",
        message: `It is published, so it still needs its text. ${blocker} Or hide it first.`,
      };
    }
  }

  const data = {
    title: values.title,
    body,
    seoTitle: values.seoTitle,
    seoDescription: values.seoDescription,
  };
  await db.pageTranslation.upsert({
    where: { pageId_locale: { pageId: page.id, locale: "en" } },
    update: data,
    create: { pageId: page.id, locale: "en", ...data },
  });

  refresh(slug);
  return { status: "saved", message: "Saved." };
}

export async function setPageVisibility(
  _previous: PageState,
  formData: FormData,
): Promise<PageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const slug = String(formData.get("slug") ?? "");
  const live = formData.get("visible") === "true";
  const page = await db.page.findUnique({
    where: { slug },
    select: {
      id: true,
      translations: { where: { locale: "en" }, select: { body: true } },
    },
  });
  if (!page) return { status: "error", message: "That page no longer exists." };

  if (live) {
    const blocker = pageLiveBlocker(page.translations[0]?.body ?? "");
    if (blocker) return { status: "error", message: blocker };
  }

  await db.page.update({
    where: { id: page.id },
    data: { visibility: live ? "live" : "hidden" },
  });
  refresh(slug);
  return {
    status: "saved",
    message: live
      ? "Published. It is on the website now."
      : "Hidden. It is off the website.",
  };
}
