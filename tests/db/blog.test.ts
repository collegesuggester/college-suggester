import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

/**
 * The blog against a real database: only live, already-published articles
 * are shown; categories without one are left out; the database refuses a
 * live article without a date and an address in the wrong shape.
 */
const { db } = await vi.hoisted(async () => {
  const { createPrismaClient } = await import("@/lib/db/client");
  const { testDatabaseUrl } = await import("./test-database");
  return { db: createPrismaClient(testDatabaseUrl()) };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db }));

const { getBlogCategories, getBlogSitemapEntries, getLivePost, listLivePosts } =
  await import("@/lib/blog/blog");

afterAll(() => db.$disconnect());

afterEach(async () => {
  await db.blogPost.deleteMany({ where: { slug: { startsWith: "dbtest-" } } });
  await db.blogCategory.deleteMany({
    where: { slug: { startsWith: "dbtest-" } },
  });
});

let serial = 0;
async function post(input: {
  live?: boolean;
  publishedAt?: Date | null;
  categoryId?: string;
  body?: string;
}) {
  serial += 1;
  const slug = `dbtest-${Date.now()}-${serial}`;
  return db.blogPost.create({
    data: {
      slug,
      authorName: "Test team",
      visibility: input.live ? "live" : "hidden",
      publishedAt:
        input.publishedAt === undefined
          ? input.live
            ? new Date(Date.now() - 60_000)
            : null
          : input.publishedAt,
      categoryId: input.categoryId ?? null,
      translations: {
        create: {
          locale: "en",
          title: `Article ${serial}`,
          body: input.body ?? "<p>Some words here.</p>",
        },
      },
    },
    select: { id: true, slug: true },
  });
}

describe("the blog", () => {
  it("shows live articles only, and not before their date", async () => {
    const live = await post({ live: true });
    const hidden = await post({});
    const later = await post({
      live: true,
      publishedAt: new Date(Date.now() + 86_400_000),
    });

    expect(await getLivePost(live.slug, "en")).toMatchObject({
      slug: live.slug,
    });
    expect(await getLivePost(hidden.slug, "en")).toBeNull();
    expect(await getLivePost(later.slug, "en")).toBeNull();

    const list = (await listLivePosts({ locale: "en", page: 1 })).posts.map(
      (p) => p.slug,
    );
    expect(list).toContain(live.slug);
    expect(list).not.toContain(hidden.slug);
    expect(list).not.toContain(later.slug);

    const sitemap = (await getBlogSitemapEntries()).map((e) => e.path);
    expect(sitemap).toContain(`/blog/${live.slug}`);
    expect(sitemap).not.toContain(`/blog/${hidden.slug}`);
  });

  it("shows English to every language, and cleans the text again on the way out", async () => {
    const live = await post({
      live: true,
      body: '<p>Fees <script>alert(1)</script><a href="javascript:x">here</a></p>',
    });
    const inHindi = await getLivePost(live.slug, "hi");
    expect(inHindi?.title).toMatch(/^Article/);
    expect(inHindi?.bodyHtml).not.toContain("<script");
    expect(inHindi?.bodyHtml).not.toContain("javascript:");
  });

  it("lists only categories that have a live article", async () => {
    const empty = await db.blogCategory.create({
      data: {
        slug: `dbtest-empty-${Date.now()}`,
        translations: { create: { locale: "en", name: "Empty one" } },
      },
      select: { id: true, slug: true },
    });
    const full = await db.blogCategory.create({
      data: {
        slug: `dbtest-full-${Date.now()}`,
        translations: { create: { locale: "en", name: "Guides" } },
      },
      select: { id: true, slug: true },
    });
    await post({ live: true, categoryId: full.id });
    await post({ categoryId: empty.id }); // hidden: doesn't count

    const slugs = (await getBlogCategories("en")).map((c) => c.slug);
    expect(slugs).toContain(full.slug);
    expect(slugs).not.toContain(empty.slug);
    const listed = await listLivePosts({
      locale: "en",
      categorySlug: full.slug,
      page: 1,
    });
    expect(listed.total).toBe(1);
  });

  it("refuses a live article with no date, and an address in the wrong shape", async () => {
    await expect(post({ live: true, publishedAt: null })).rejects.toThrow(
      /blog_posts_live_has_date/,
    );
    await expect(
      db.blogPost.create({
        data: { slug: "Has Spaces", authorName: "x" },
      }),
    ).rejects.toThrow(/blog_posts_slug_shape/);
  });
});
