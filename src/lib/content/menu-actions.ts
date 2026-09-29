"use server";

import { revalidatePath } from "next/cache";

import type { AuditAction } from "@/lib/audit/areas";
import { audit } from "@/lib/audit/audit";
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

/** What a menu link says, for the activity log. */
async function logMenuItem(id: string, action: AuditAction, verb: string) {
  const item = await db.menuItem.findUnique({
    where: { id },
    select: {
      menu: { select: { key: true } },
      translations: { where: { locale: "en" }, select: { label: true } },
    },
  });
  const label = item?.translations[0]?.label ?? "a link";
  await audit({
    action,
    entityType: "menu_item",
    entityId: id,
    entityLabel: label,
    summary:
      `${verb} the ${item?.menu.key ?? ""} menu link "${label}".`.replace(
        "the  menu",
        "the menu",
      ),
  });
}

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
    select: {
      id: true,
      translations: { where: { locale: "en" }, select: { label: true } },
    },
  });
  if (!item) return GONE;
  const oldLabel = item.translations[0]?.label ?? null;

  await db.menuItemTranslation.upsert({
    where: { menuItemId_locale: { menuItemId: id, locale: "en" } },
    update: { label },
    create: { menuItemId: id, locale: "en", label },
  });
  refresh();
  if (oldLabel !== label) {
    await audit({
      action: "menu_item.rename",
      entityType: "menu_item",
      entityId: id,
      entityLabel: label,
      summary: `Renamed the menu link "${oldLabel ?? ""}" to "${label}".`,
      changes: { label: { from: oldLabel, to: label } },
    });
  }
  return { status: "saved", message: "Saved." };
}

export async function setMenuItemVisible(
  _previous: MenuState,
  formData: FormData,
): Promise<MenuState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const visible = formData.get("visible") === "true";
  const { count } = await db.menuItem.updateMany({
    where: { id },
    data: { isVisible: visible },
  });
  if (count === 0) return GONE;
  refresh();
  await logMenuItem(
    id,
    visible ? "menu_item.show" : "menu_item.hide",
    visible ? "Showed" : "Hid",
  );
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
  await logMenuItem(
    id,
    "menu_item.move",
    formData.get("direction") === "up" ? "Moved up" : "Moved down",
  );
  return { status: "saved", message: "Moved." };
}
