"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { changedFields, describeFields } from "@/lib/audit/changes";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { parseJeeSetting } from "./jee-setting-schema";

/**
 * Saves the JEE Main candidate count from the admin Settings page. The value
 * lives in `site_settings` (key `jee_main_candidates`), the same place the
 * student-facing filter reads it from, so a change shows straight away.
 */

export type JeeSettingState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string; errors?: Record<string, string> };

export async function saveJeeSetting(
  _previous: JeeSettingState,
  formData: FormData,
): Promise<JeeSettingState> {
  if (!(await requireContentEditor())) {
    return { status: "error", message: "You can't change settings." };
  }

  const input: Record<string, string> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string") input[key] = value;
  }
  const parsed = parseJeeSetting(input);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const { candidates, year, sourceUrl } = parsed.values;

  const before = (
    await db.siteSetting.findUnique({
      where: { key: "jee_main_candidates" },
      select: { value: true },
    })
  )?.value as Record<string, unknown> | undefined;
  await db.siteSetting.upsert({
    where: { key: "jee_main_candidates" },
    update: { value: { candidates, year, sourceUrl } },
    create: {
      key: "jee_main_candidates",
      value: { candidates, year, sourceUrl },
    },
  });

  // The college list shows the percentile box only when a count is set.
  revalidatePath("/", "layout");

  const changes = changedFields(before ?? null, {
    candidates,
    year,
    sourceUrl,
  });
  if (Object.keys(changes).length > 0) {
    await audit({
      action: "settings.update",
      entityType: "setting",
      entityId: "jee_main_candidates",
      entityLabel: "JEE Main candidates",
      summary: `Changed JEE Main candidates: ${describeFields(changes)}.`,
      changes,
    });
  }
  return {
    status: "saved",
    message:
      candidates === null
        ? "Saved. The percentile box is hidden until a count is set."
        : "Saved. Students can now search by JEE percentile.",
  };
}
