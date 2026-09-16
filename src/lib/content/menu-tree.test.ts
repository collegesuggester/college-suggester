import { describe, expect, it } from "vitest";

import { buildMenuTree, type MenuItemRow } from "./menu-tree";

function row(overrides: Partial<MenuItemRow> & { id: string }): MenuItemRow {
  return {
    parentId: null,
    url: `/${overrides.id}`,
    sortOrder: 0,
    page: null,
    translations: [{ locale: "en", label: overrides.id }],
    ...overrides,
  };
}

describe("buildMenuTree", () => {
  it("orders items by sortOrder, not by the order rows arrive in", () => {
    const tree = buildMenuTree(
      [
        row({ id: "contact", sortOrder: 3 }),
        row({ id: "home", sortOrder: 1 }),
        row({ id: "about", sortOrder: 2 }),
      ],
      "en",
    );

    expect(tree.map((link) => link.label)).toEqual([
      "home",
      "about",
      "contact",
    ]);
  });

  it("nests children under their parent, in order", () => {
    const tree = buildMenuTree(
      [
        row({ id: "courses", sortOrder: 1 }),
        row({ id: "mba", parentId: "courses", sortOrder: 2 }),
        row({ id: "btech", parentId: "courses", sortOrder: 1 }),
      ],
      "en",
    );

    expect(tree).toHaveLength(1);
    expect(tree[0]?.children.map((child) => child.label)).toEqual([
      "btech",
      "mba",
    ]);
  });

  it("uses the visitor's language when it is translated", () => {
    const tree = buildMenuTree(
      [
        row({
          id: "home",
          translations: [
            { locale: "en", label: "Home" },
            { locale: "hi", label: "होम" },
          ],
        }),
      ],
      "hi",
    );

    expect(tree[0]?.label).toBe("होम");
  });

  it("falls back to English until a translation exists (I18N-06)", () => {
    const tree = buildMenuTree(
      [row({ id: "home", translations: [{ locale: "en", label: "Home" }] })],
      "bn",
    );

    expect(tree[0]?.label).toBe("Home");
  });

  it("drops an item with no label at all rather than rendering a blank link", () => {
    expect(
      buildMenuTree([row({ id: "home", translations: [] })], "en"),
    ).toEqual([]);
    expect(
      buildMenuTree(
        [row({ id: "home", translations: [{ locale: "en", label: "  " }] })],
        "en",
      ),
    ).toEqual([]);
  });

  it("links to a page by its slug", () => {
    const tree = buildMenuTree(
      [
        row({
          id: "about",
          url: null,
          page: { slug: "about", visibility: "live" },
        }),
      ],
      "en",
    );

    expect(tree[0]?.href).toBe("/about");
  });

  it("drops an item whose page is hidden, so the menu has no dead links", () => {
    const tree = buildMenuTree(
      [
        row({
          id: "about",
          url: null,
          page: { slug: "about", visibility: "hidden" },
        }),
      ],
      "en",
    );

    expect(tree).toEqual([]);
  });

  it("drops an item that points nowhere", () => {
    expect(buildMenuTree([row({ id: "home", url: "   " })], "en")).toEqual([]);
  });

  it("prefers the admin's URL over the linked page", () => {
    const tree = buildMenuTree(
      [
        row({
          id: "about",
          url: "/about-us",
          page: { slug: "about", visibility: "live" },
        }),
      ],
      "en",
    );

    expect(tree[0]?.href).toBe("/about-us");
  });

  it("drops a child whose parent was dropped", () => {
    const tree = buildMenuTree(
      [
        row({ id: "courses", translations: [] }),
        row({ id: "btech", parentId: "courses" }),
      ],
      "en",
    );

    expect(tree).toEqual([]);
  });

  it("drops a child whose parent is not in the menu", () => {
    const tree = buildMenuTree(
      [row({ id: "btech", parentId: "missing" })],
      "en",
    );

    expect(tree).toEqual([]);
  });

  it("returns nothing for an empty menu", () => {
    expect(buildMenuTree([], "en")).toEqual([]);
  });
});
