"use server";

import { revalidatePath } from "next/cache";

import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { type Direction, moveId } from "./content-order";

/**
 * The header and footer links (A15, ADM-05): rename, show or hide, and
 * reorder. Content editors and admins ("content.write"). The links' addresses
 * are fixed in code and the database; the client changes the words and what
 * is shown, so a typo can't send visitors to a missing page.
 */

export type MenuState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string };

const NOT_ALLOWED: MenuState = {
  status: "error",
  message: "You can't edit the menus.",
};
const GONE: MenuState = {
  status: "error",
  message: "That link no longer exists. Reload the page.",
};

function refresh() {
  revalidatePath("/admin/content/menus");
  revalidatePath("/", "layout");
}

export async function renameMenuItem(
  _previous: MenuState,
  formData: FormData,
): Promise<MenuState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const label = String(formData.get("label") ?? "").trim();
  if (label.length < 2) {
    return {
      status: "error",
      message: "Enter the link's words (at least 2 characters).",
    };
  }
  if (label.length > 40) {
    return {
      status: "error",
      message: "The words can be at most 40 characters.",
    };
  }

  const item = await db.menuItem.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!item) return GONE;

  await db.menuItemTranslation.upsert({
    where: { menuItemId_locale: { menuItemId: id, locale: "en" } },
    update: { label },
    create: { menuItemId: id, locale: "en", label },
  });
  refresh();
  return { status: "saved", message: "Saved." };
}

export async function setMenuItemVisible(
  _previous: MenuState,
  formData: FormData,
): Promise<MenuState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const { count } = await db.menuItem.updateMany({
    where: { id: String(formData.get("id") ?? "") },
    data: { isVisible: formData.get("visible") === "true" },
  });
  if (count === 0) return GONE;
  refresh();
  return { status: "saved", message: "Saved." };
}

export async function moveMenuItem(
  _previous: MenuState,
  formData: FormData,
): Promise<MenuState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const item = await db.menuItem.findUnique({
    where: { id },
    select: { menuId: true, parentId: true },
  });
  if (!item) return GONE;

  // Only among its neighbours: the same menu, under the same parent.
  const siblings = await db.menuItem.findMany({
    where: { menuId: item.menuId, parentId: item.parentId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, sortOrder: true },
  });
  const next = moveId(
    siblings.map((row) => row.id),
    id,
    (formData.get("direction") === "up" ? "up" : "down") as Direction,
  );
  // The new order takes the same set of positions, in order.
  const slots = siblings.map((row) => row.sortOrder);
  await db.$transaction(
    next.map((rowId, index) =>
      db.menuItem.update({
        where: { id: rowId },
        data: { sortOrder: slots[index]! },
      }),
    ),
  );
  refresh();
  return { status: "saved", message: "Moved." };
}
