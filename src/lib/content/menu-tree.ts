/**
 * Turns menu rows from the database into the links the header and footer render
 * (ADM-05: menus are admin-managed; I18N-06: English fallback).
 *
 * Pure on purpose — the rules below are the ones that keep a broken menu item
 * from reaching visitors, so they are unit-tested rather than trusted.
 */

/** Shape read from `menu_items` (only the columns the menu needs). */
export type MenuItemRow = {
  id: string;
  parentId: string | null;
  url: string | null;
  sortOrder: number;
  page: { slug: string; visibility: "live" | "hidden" } | null;
  translations: { locale: string; label: string }[];
};

export type MenuLink = {
  id: string;
  href: string;
  label: string;
  children: MenuLink[];
};

const DEFAULT_LOCALE = "en";

/** An item points either at a URL typed by the admin or at a page we host. */
function hrefFor(item: MenuItemRow): string | null {
  const url = item.url?.trim();
  if (url) return url;

  // A hidden page would 404, so the menu item disappears with it.
  if (item.page && item.page.visibility === "live") {
    return `/${item.page.slug.replace(/^\/+/, "")}`;
  }
  return null;
}

/** The visitor's language, falling back to English until a translation exists. */
function labelFor(item: MenuItemRow, locale: string): string | null {
  const inLocale = item.translations.find((t) => t.locale === locale)?.label;
  const inEnglish = item.translations.find(
    (t) => t.locale === DEFAULT_LOCALE,
  )?.label;
  return inLocale?.trim() || inEnglish?.trim() || null;
}

/**
 * Builds the ordered, nested links for one menu.
 *
 * Items are dropped when they have nowhere to go or nothing to say, and a child
 * whose parent was dropped goes with it — a menu never renders a dead link.
 * Callers pass rows already filtered to `is_visible = true`.
 */
export function buildMenuTree(
  items: MenuItemRow[],
  locale: string,
): MenuLink[] {
  const linksById = new Map<string, MenuLink>();

  for (const item of items) {
    const href = hrefFor(item);
    const label = labelFor(item, locale);
    if (href && label) {
      linksById.set(item.id, { id: item.id, href, label, children: [] });
    }
  }

  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const roots: MenuLink[] = [];

  for (const item of sorted) {
    const link = linksById.get(item.id);
    if (!link) continue;

    const parent = item.parentId ? linksById.get(item.parentId) : undefined;
    if (item.parentId && !parent) continue; // parent was dropped, so this goes too
    if (parent) parent.children.push(link);
    else roots.push(link);
  }

  return roots;
}
