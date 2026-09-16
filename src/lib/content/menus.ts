import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import { buildMenuTree, type MenuLink } from "./menu-tree";

/**
 * Menus the admin panel manages (docs/04 §menus). Keys are fixed in code so a
 * typo can't silently empty the header; their items and labels are all editable.
 */
export const MENU_KEYS = [
  "header",
  "footer_quick_links",
  "footer_important",
  "footer_support",
] as const;

export type MenuKey = (typeof MENU_KEYS)[number];

/**
 * The links for one menu, in the visitor's language.
 *
 * Cached per request, so the header and footer each cost one query even though
 * every page renders them. An empty array is a valid answer: a menu the client
 * has emptied simply doesn't render.
 */
export const getMenu = cache(
  async (key: MenuKey, locale: string): Promise<MenuLink[]> => {
    const menu = await db.menu.findUnique({
      where: { key },
      select: {
        items: {
          where: { isVisible: true },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            parentId: true,
            url: true,
            sortOrder: true,
            page: { select: { slug: true, visibility: true } },
            translations: {
              where: { locale: { in: [locale, "en"] } },
              select: { locale: true, label: true },
            },
          },
        },
      },
    });

    return menu ? buildMenuTree(menu.items, locale) : [];
  },
);
