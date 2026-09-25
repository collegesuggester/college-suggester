"use server";

import { revalidatePath } from "next/cache";

import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import {
  type Direction,
  HOMEPAGE_FIXED_SECTIONS,
  moveId,
} from "./content-order";

/**
 * Showing, hiding and reordering the homepage sections (ADM-07). Live on the
 * next page load. Content editors and admins may do this ("content.write").
 */

export type HomepageState =
  | { status: "idle" }
  | { status: "done"; message: string }
  | { status: "error"; message: string };

const NOT_ALLOWED: HomepageState = {
  status: "error",
  message: "You can't change the homepage.",
};

export async function setSectionVisible(
  _previous: HomepageState,
  formData: FormData,
): Promise<HomepageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const key = String(formData.get("key") ?? "");
  const visible = formData.get("visible") === "true";
  const { count } = await db.homepageSection.updateMany({
    where: { key },
    data: { isVisible: visible },
  });
  if (count === 0)
    return { status: "error", message: "That section no longer exists." };

  revalidatePath("/", "layout");
  return { status: "done", message: visible ? "Shown." : "Hidden." };
}

export async function moveSection(
  _previous: HomepageState,
  formData: FormData,
): Promise<HomepageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const key = String(formData.get("key") ?? "");
  const direction = formData.get("direction") === "up" ? "up" : "down";
  const all = await db.homepageSection.findMany({
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    select: { id: true, key: true, sortOrder: true },
  });
  // The top of the page (headline, form) is not part of the arrangement.
  const rows = all.filter((row) => !HOMEPAGE_FIXED_SECTIONS.has(row.key));
  const target = rows.find((row) => row.key === key);
  if (!target) {
    return { status: "error", message: "That section can't be moved." };
  }

  const next = moveId(
    rows.map((row) => row.id),
    target.id,
    direction as Direction,
  );
  // The new order takes the same set of positions, in order.
  const slots = rows.map((row) => row.sortOrder);
  await db.$transaction(
    next.map((id, index) =>
      db.homepageSection.update({
        where: { id },
        data: { sortOrder: slots[index]! },
      }),
    ),
  );

  revalidatePath("/", "layout");
  return { status: "done", message: "Moved." };
}
