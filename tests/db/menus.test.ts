import { afterAll, describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";
import { buildMenuTree, type MenuItemRow } from "@/lib/content/menu-tree";

import { testDatabaseUrl } from "./test-database";

const db = createPrismaClient(testDatabaseUrl());

afterAll(() => db.$disconnect());

/** The same shape the site reads (src/lib/content/menus.ts). */
async function readMenu(
  key: string,
  locale: string,
  { visibleOnly = true } = {},
): Promise<MenuItemRow[]> {
  const menu = await db.menu.findUnique({
    where: { key },
    select: {
      items: {
        where: visibleOnly ? { isVisible: true } : {},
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
  return menu?.items ?? [];
}

describe("seeded menus", () => {
  it("creates the header and the three footer columns", async () => {
    const menus = await db.menu.findMany({ orderBy: { key: "asc" } });
    expect(menus.map((menu) => menu.key)).toEqual([
      "footer_important",
      "footer_quick_links",
      "footer_support",
      "header",
    ]);
  });

  it("labels every item in all four languages", async () => {
    const items = await db.menuItem.findMany({
      select: { url: true, translations: { select: { locale: true } } },
    });

    expect(items).not.toHaveLength(0);
    for (const item of items) {
      expect(item.translations.map((t) => t.locale).sort()).toEqual([
        "bn",
        "en",
        "hi",
        "or",
      ]);
    }
  });

  it("only shows links whose page is built, so the menu has no dead links", async () => {
    const visible = await readMenu("header", "en");
    // Each step that finishes a page switches its link on; the rest wait.
    expect(buildMenuTree(visible, "en").map((link) => link.href)).toEqual([
      "/",
      "/universities",
      "/courses",
      "/compare",
      "/college-finder",
      "/admission",
      "/plans",
    ]);
  });

  it("shows the Admission page now that it is built", async () => {
    const visible = await readMenu("header", "en");
    expect(buildMenuTree(visible, "en").map((link) => link.href)).toContain(
      "/admission",
    );
  });

  it("switches a link on in every menu it appears in", async () => {
    const footer = await readMenu("footer_quick_links", "en");
    expect(buildMenuTree(footer, "en").map((link) => link.href)).toEqual([
      "/universities",
      "/courses",
      "/compare",
      "/college-finder",
      "/plans",
    ]);
  });

  it("keeps the legal pages out of the footer until the client writes them", async () => {
    const important = await readMenu("footer_important", "en");
    // Only the built Admission page is there; About and the legal pages wait.
    expect(buildMenuTree(important, "en").map((link) => link.href)).toEqual([
      "/admission",
    ]);
  });

  it("keeps the rest of the menu ready for the admin to switch on", async () => {
    const all = await readMenu("header", "en", { visibleOnly: false });
    expect(buildMenuTree(all, "en").map((link) => link.href)).toEqual([
      "/",
      "/universities",
      "/courses",
      "/compare",
      "/college-finder",
      "/admission",
      "/plans",
      // Hidden until the client publishes articles.
      "/blog",
    ]);
  });

  it("renders each footer column in the order the client will see", async () => {
    const columns = await Promise.all(
      ["footer_quick_links", "footer_important", "footer_support"].map((key) =>
        readMenu(key, "en", { visibleOnly: false }),
      ),
    );

    expect(columns.map((items) => buildMenuTree(items, "en").length)).toEqual([
      6, 4, 4,
    ]);
    expect(
      buildMenuTree(columns[1] ?? [], "en").map((link) => link.href),
    ).toEqual(["/about", "/admission", "/privacy-policy", "/terms"]);
  });

  it("gives a Hindi visitor Hindi labels", async () => {
    const items = await readMenu("header", "hi", { visibleOnly: false });
    expect(buildMenuTree(items, "hi").map((link) => link.label)).toContain(
      "यूनिवर्सिटी",
    );
  });

  it("gives an Odia visitor Odia labels", async () => {
    const items = await readMenu("footer_support", "or", {
      visibleOnly: false,
    });
    expect(buildMenuTree(items, "or").map((link) => link.label)).toContain(
      "ଯୋଗାଯୋଗ କରନ୍ତୁ",
    );
  });
});
