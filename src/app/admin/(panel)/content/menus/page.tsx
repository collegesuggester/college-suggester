import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { MENU_KEYS } from "@/lib/content/menus";
import { db } from "@/lib/db";

import { MenuItemRow } from "./menu-item-row";

export const metadata: Metadata = { title: "Menus" };

const MENU_TITLES: Record<(typeof MENU_KEYS)[number], string> = {
  header: "Header (top of every page)",
  footer_quick_links: "Footer: quick links",
  footer_important: "Footer: important links",
  footer_support: "Footer: support",
};

/** The site's links, renamed, hidden and reordered here (A15). */
export default async function MenusPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const menus = await db.menu.findMany({
    select: {
      key: true,
      items: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          parentId: true,
          url: true,
          isVisible: true,
          page: { select: { slug: true } },
          translations: { where: { locale: "en" }, select: { label: true } },
        },
      },
    },
  });
  const byKey = new Map(menus.map((menu) => [menu.key, menu.items]));

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <Link
          href="/admin/content"
          className="text-sm font-medium text-primary-700"
        >
          ← Content
        </Link>
        <h1 className="mt-2 text-xl font-bold">Menus</h1>
        <p className="mt-1 text-sm text-gray-600">
          Rename a link, hide it, or move it up or down. A link to a page you
          haven&rsquo;t published yet stays out of the menu on its own.
        </p>
      </div>

      {MENU_KEYS.map((key) => {
        // Top-level links only; a link under another keeps its parent's order.
        const items = (byKey.get(key) ?? []).filter(
          (item) => item.parentId === null,
        );
        if (items.length === 0) return null;
        return (
          <section key={key} aria-labelledby={`menu-${key}`}>
            <h2
              id={`menu-${key}`}
              className="font-heading font-semibold text-ink"
            >
              {MENU_TITLES[key]}
            </h2>
            <ul className="mt-2 grid gap-2">
              {items.map((item, index) => (
                <MenuItemRow
                  key={item.id}
                  id={item.id}
                  label={item.translations[0]?.label ?? ""}
                  target={item.page ? `/${item.page.slug}` : (item.url ?? "")}
                  visible={item.isVisible}
                  first={index === 0}
                  last={index === items.length - 1}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
