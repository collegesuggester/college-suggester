"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";
import { slugify, universitySlug } from "@/lib/slug";

import { resolveCity } from "./cities";
import { universityEnglishText, universityRecord } from "./catalogue-records";
import {
  archiveRedirectOptions,
  isCatalogueRedirectTarget,
  universityPath,
} from "./university-paths";
import {
  liveBlockers,
  parseUniversity,
  type UniversityErrors,
} from "./university-schema";
import { localizedName } from "./format";

/**
 * Changing universities from the admin panel (ADM-02, ADM-07, ADM-09).
 *
 * - Nothing reaches students unchecked: going Live needs a verification date
 *   and a source (ADM-10).
 * - Nothing is deleted: "delete" is Archive, which hides the page and sends
 *   its address somewhere useful with a permanent redirect, so links from
 *   Google and old WhatsApp messages keep working. Restore undoes it.
 * - Changing a page's address leaves a redirect behind for the same reason.
 */

export type UniversityFormState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: UniversityErrors };

export type UniversityStatusState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string; blockers?: string[] };

/** The list and the university's own page both show its status. */
function refreshAdmin(id: string) {
  revalidatePath("/admin/universities");
  revalidatePath(`/admin/universities/${id}`);
}

/**
 * A university as its form sees it (place names, not ids; the English text
 * alongside), so the activity log can say what an edit changed.
 */
async function formSnapshot(id: string) {
  const row = await db.university.findUnique({
    where: { id },
    include: {
      state: { select: { slug: true } },
      city: { select: { nameI18n: true } },
      group: { select: { name: true } },
      translations: { where: { locale: "en" } },
    },
  });
  if (!row) return null;
  const { state, city, group, translations, ...fields } = row;
  const text = translations[0];
  return {
    ...fields,
    state: state.slug,
    city: localizedName(city.nameI18n, "en"),
    campusGroup: group?.name ?? null,
    overviewShort: text?.overviewShort ?? null,
    about: text?.about ?? null,
    highlights: text?.highlights ?? [],
    facilities: text?.facilities ?? [],
    admissionProcess: text?.admissionProcess ?? null,
    otherRankings: text?.otherRankings ?? null,
    seoTitle: text?.seoTitle ?? null,
    seoDescription: text?.seoDescription ?? null,
  };
}

/** Who did what to this university, for the activity log. */
async function logUniversity(
  id: string,
  name: string,
  action: AuditAction,
  summary: string,
  changes?: Record<string, unknown>,
) {
  await audit({
    action,
    entityType: "university",
    entityId: id,
    entityLabel: name,
    summary,
    changes: changes ?? null,
  });
}

function formObject(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

export async function saveUniversity(
  _previous: UniversityFormState,
  formData: FormData,
): Promise<UniversityFormState> {
  const editor = await requireContentEditor();
  if (!editor) {
    return { status: "error", message: "You can't edit universities." };
  }

  const id = String(formData.get("id") ?? "") || null;
  const parsed = parseUniversity(formObject(formData));
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const values = parsed.values;

  if (!slugify(values.city)) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: { city: "Write the city in English letters." },
    };
  }

  if (values.campusGroup && !slugify(values.campusGroup)) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: { campusGroup: "Write the group name in English letters." },
    };
  }

  const state = await db.state.findUnique({
    where: { slug: values.stateSlug },
    select: { id: true, slug: true },
  });
  if (!state) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: { stateSlug: "Choose a state." },
    };
  }

  const current = id
    ? await db.university.findUnique({
        where: { id },
        select: { id: true, slug: true, visibility: true, archivedAt: true },
      })
    : null;
  if (id && !current) {
    return { status: "error", message: "That university no longer exists." };
  }

  const slug =
    values.slug ?? universitySlug(values.shortName ?? values.name, values.city);
  if (!slug) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: { slug: "Give the page a web address in English letters." },
    };
  }

  const clash = await db.university.findUnique({
    where: { slug },
    select: { id: true, name: true },
  });
  if (clash && clash.id !== current?.id) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: {
        slug: `${clash.name} already uses /universities/${slug}. Choose a different web address.`,
      },
    };
  }

  const before = current ? await formSnapshot(current.id) : null;

  const slugChanged = current !== null && current.slug !== slug;
  if (slugChanged && current.archivedAt) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: { slug: "Restore the university before changing its address." },
    };
  }

  // A live page stays trustworthy: an edit can't quietly remove what it
  // needed to go live.
  if (current?.visibility === "live") {
    const blockers = liveBlockers({ ...values, archivedAt: null });
    if (blockers.length > 0) {
      return {
        status: "error",
        message: `It's live on the website, so it still needs this: ${blockers.join(" ")} Or hide it first.`,
      };
    }
  }

  const saved = await db.$transaction(async (tx) => {
    const cityId = await resolveCity(tx, values.city, state);
    const groupSlug = values.campusGroup ? slugify(values.campusGroup) : "";
    const group = groupSlug
      ? await tx.universityGroup.upsert({
          where: { slug: groupSlug },
          update: {},
          create: { slug: groupSlug, name: values.campusGroup! },
          select: { id: true },
        })
      : null;
    const data = {
      ...universityRecord(values),
      groupId: group?.id ?? null,
      slug,
      stateId: state.id,
      cityId,
    };

    const university = current
      ? await tx.university.update({
          where: { id: current.id },
          data,
          select: { id: true },
        })
      : await tx.university.create({
          // New universities start hidden: nobody sees them until checked.
          data: { ...data, visibility: "hidden" },
          select: { id: true },
        });

    await tx.universityTranslation.upsert({
      where: {
        universityId_locale: { universityId: university.id, locale: "en" },
      },
      update: universityEnglishText(values),
      create: {
        universityId: university.id,
        locale: "en",
        ...universityEnglishText(values),
      },
    });

    const newPath = universityPath(slug);
    // This address now belongs to a real page again.
    await tx.slugRedirect.deleteMany({ where: { fromPath: newPath } });

    if (slugChanged) {
      const oldPath = universityPath(current.slug);
      await tx.slugRedirect.upsert({
        where: { fromPath: oldPath },
        update: { toPath: newPath },
        create: { fromPath: oldPath, toPath: newPath },
      });
      // No chains: older addresses go straight to the newest one.
      await tx.slugRedirect.updateMany({
        where: { toPath: oldPath },
        data: { toPath: newPath },
      });
    }

    return university;
  });

  refreshAdmin(saved.id);

  const changes = changedFields(
    before,
    {
      ...universityRecord(values),
      slug,
      state: values.stateSlug,
      city: values.city,
      campusGroup: values.campusGroup,
      ...universityEnglishText(values),
    },
    { omit: ["translationStatus"] },
  );
  if (!current) {
    await logUniversity(
      saved.id,
      values.name,
      "university.create",
      `Added ${values.name} (hidden).`,
    );
  } else if (Object.keys(changes).length > 0) {
    await logUniversity(
      saved.id,
      values.name,
      "university.update",
      `Edited ${values.name}: ${describeFields(changes)}.`,
      changes,
    );
  }

  if (!current) {
    redirect(`/admin/universities/${saved.id}?created=1`);
  }

  return {
    status: "saved",
    message: slugChanged
      ? `Saved. The old address /universities/${current.slug} now sends visitors here.`
      : "Saved.",
  };
}

export async function setUniversityVisibility(
  _previous: UniversityStatusState,
  formData: FormData,
): Promise<UniversityStatusState> {
  const editor = await requireContentEditor();
  if (!editor) {
    return { status: "error", message: "You can't edit universities." };
  }

  const id = String(formData.get("id") ?? "");
  const visibility = formData.get("visibility");
  if (visibility !== "live" && visibility !== "hidden") {
    return { status: "error", message: "Choose Live or Hidden." };
  }

  const university = await db.university.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      visibility: true,
      lastVerifiedOn: true,
      dataSourceUrls: true,
      archivedAt: true,
    },
  });
  if (!university) {
    return { status: "error", message: "That university no longer exists." };
  }

  if (visibility === "live") {
    const blockers = liveBlockers(university);
    if (blockers.length > 0) {
      return {
        status: "error",
        message: "It can't go live yet:",
        blockers,
      };
    }
  }

  await db.university.update({ where: { id }, data: { visibility } });
  refreshAdmin(id);
  if (university.visibility !== visibility) {
    await logUniversity(
      id,
      university.name,
      visibility === "live" ? "university.publish" : "university.hide",
      visibility === "live"
        ? `Made ${university.name} live.`
        : `Hid ${university.name}.`,
      { visibility: { from: university.visibility, to: visibility } },
    );
  }

  return {
    status: "done",
    message:
      visibility === "live"
        ? "It's live: students can see it now."
        : "It's hidden: students can no longer see it.",
  };
}

export async function archiveUniversity(
  _previous: UniversityStatusState,
  formData: FormData,
): Promise<UniversityStatusState> {
  const editor = await requireContentEditor();
  if (!editor) {
    return { status: "error", message: "You can't edit universities." };
  }

  const id = String(formData.get("id") ?? "");
  const target = String(formData.get("redirectTo") ?? "");

  const university = await db.university.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      archivedAt: true,
      city: { select: { slug: true, nameI18n: true } },
      state: { select: { slug: true, nameI18n: true } },
    },
  });
  if (!university) {
    return { status: "error", message: "That university no longer exists." };
  }
  if (university.archivedAt) {
    return { status: "error", message: "It's already archived." };
  }

  // Only the offered places, never an arbitrary address from the form.
  const allowed = archiveRedirectOptions({
    citySlug: university.city.slug,
    cityName: localizedName(university.city.nameI18n, "en"),
    stateSlug: university.state.slug,
    stateName: localizedName(university.state.nameI18n, "en"),
  }).map((option) => option.path);
  if (!allowed.includes(target) || !isCatalogueRedirectTarget(target)) {
    return {
      status: "error",
      message: "Choose where its page should send visitors.",
    };
  }

  const fromPath = universityPath(university.slug);
  await db.$transaction([
    db.university.update({
      where: { id },
      data: { archivedAt: new Date(), visibility: "hidden" },
    }),
    // Older addresses of this page still point at it, and follow this one
    // (see redirects.ts), so a restore brings them all back at once.
    db.slugRedirect.upsert({
      where: { fromPath },
      update: { toPath: target },
      create: { fromPath, toPath: target },
    }),
  ]);
  refreshAdmin(id);
  await logUniversity(
    id,
    university.name,
    "university.archive",
    `Archived ${university.name}; its page now sends visitors to ${target}.`,
    { redirectTo: target },
  );

  return {
    status: "done",
    message: `Archived. Its page now sends visitors to ${target}.`,
  };
}

export async function restoreUniversity(
  _previous: UniversityStatusState,
  formData: FormData,
): Promise<UniversityStatusState> {
  const editor = await requireContentEditor();
  if (!editor) {
    return { status: "error", message: "You can't edit universities." };
  }

  const id = String(formData.get("id") ?? "");
  const university = await db.university.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, archivedAt: true },
  });
  if (!university) {
    return { status: "error", message: "That university no longer exists." };
  }
  if (!university.archivedAt) {
    return { status: "error", message: "It isn't archived." };
  }

  const path = universityPath(university.slug);
  await db.$transaction([
    // Back as Hidden: someone checks it before it goes live again.
    db.university.update({ where: { id }, data: { archivedAt: null } }),
    // Its older addresses already point at this path, so they work again too.
    db.slugRedirect.deleteMany({ where: { fromPath: path } }),
  ]);
  refreshAdmin(id);
  await logUniversity(
    id,
    university.name,
    "university.restore",
    `Restored ${university.name} as hidden.`,
  );

  return {
    status: "done",
    message: "Restored as Hidden. Check it, then make it live.",
  };
}
