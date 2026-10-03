import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { createPost, deleteCategory } from "@/lib/blog/blog-actions";
import { db } from "@/lib/db";

import { inputClasses } from "../../form-parts";
import { CategoryForm } from "./category-form";

export const metadata: Metadata = { title: "Blog" };

const day = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

/**
 * The blog's articles and categories (BLOG-01). A new article starts hidden
 * with just a title; publishing needs a real article (150+ words).
 */
export default async function AdminBlogPage() {
  if (!(await requireContentEditor())) notFound();

  const [posts, categories] = await Promise.all([
    db.blogPost.findMany({
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        slug: true,
        visibility: true,
        publishedAt: true,
        updatedAt: true,
        translations: { where: { locale: "en" }, select: { title: true } },
        category: {
          select: {
            translations: { where: { locale: "en" }, select: { name: true } },
          },
        },
      },
    }),
    db.blogCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      select: {
        slug: true,
        translations: { where: { locale: "en" }, select: { name: true } },
        _count: { select: { posts: true } },
      },
    }),
  ]);

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href="/admin/content"
          className="text-sm text-primary-700 hover:underline"
        >
          ← Content
        </Link>
        <h1 className="mt-1 text-xl font-bold">Blog</h1>
        <p className="mt-1 max-w-3xl text-sm text-gray-600">
          Articles appear at /blog once published. Each ends with the free
          counselling form, and can show related universities. Written in
          English; every language shows the English text for now.
        </p>
      </div>

      <form
        action={createPost}
        className="flex flex-wrap items-end gap-2 rounded-lg border border-gray-200 bg-white p-4"
      >
        <label className="grid flex-1 gap-1 text-sm">
          <span className="font-medium text-gray-700">New article title</span>
          <input
            name="title"
            required
            minLength={5}
            maxLength={150}
            placeholder="e.g. How to choose a B.Tech college in Odisha"
            className={inputClasses}
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-800"
        >
          Start writing
        </button>
      </form>

      {posts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
          No articles yet.
        </div>
      ) : (
        <ul aria-label="Articles" className="grid gap-2">
          {posts.map((post) => (
            <li key={post.id}>
              <Link
                href={`/admin/content/blog/${post.id}` as Route}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 hover:bg-primary-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">
                    {post.translations[0]?.title ?? post.slug}
                  </span>
                  <span className="block text-sm text-gray-500">
                    /blog/{post.slug}
                    {post.category?.translations[0] &&
                      ` · ${post.category.translations[0].name}`}
                    {" · "}
                    {post.publishedAt
                      ? `published ${day.format(post.publishedAt)}`
                      : `edited ${day.format(post.updatedAt)}`}
                  </span>
                </span>
                <Badge tone={post.visibility === "live" ? "green" : "gray"}>
                  {post.visibility === "live" ? "Live" : "Hidden"}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section
        aria-labelledby="categories-heading"
        className="grid gap-3 rounded-lg border border-gray-200 bg-white p-4"
      >
        <h2 id="categories-heading" className="font-semibold">
          Categories
        </h2>
        {categories.length > 0 && (
          <ul aria-label="Categories" className="grid gap-1">
            {categories.map((category) => (
              <li
                key={category.slug}
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <span className="font-medium text-ink">
                  {category.translations[0]?.name ?? category.slug}
                </span>
                <span className="text-gray-500">
                  /blog/category/{category.slug} · {category._count.posts}{" "}
                  {category._count.posts === 1 ? "article" : "articles"}
                </span>
                <form action={deleteCategory} className="ms-auto">
                  <input type="hidden" name="slug" value={category.slug} />
                  <button
                    type="submit"
                    className="min-h-9 rounded-md px-2 text-sm text-red-700 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <CategoryForm />
      </section>
    </div>
  );
}
