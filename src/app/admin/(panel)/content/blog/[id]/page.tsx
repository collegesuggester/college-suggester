import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { historyHref } from "@/lib/audit/activity-filters";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { deletePost } from "@/lib/blog/blog-actions";
import { db } from "@/lib/db";
import { readVariants } from "@/lib/media/image-rules";

import { PostEditor } from "./post-editor";

export const metadata: Metadata = { title: "Edit article" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminBlogPostPage({
  params,
}: PageProps<"/admin/content/blog/[id]">) {
  if (!(await requireContentEditor())) notFound();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [post, categories, universities] = await Promise.all([
    db.blogPost.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        visibility: true,
        categoryId: true,
        authorName: true,
        translations: { where: { locale: "en" } },
        universities: {
          orderBy: { sortOrder: "asc" },
          select: { universityId: true },
        },
        cover: { select: { variants: true, altI18n: true } },
      },
    }),
    db.blogCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      select: {
        id: true,
        slug: true,
        translations: { where: { locale: "en" }, select: { name: true } },
      },
    }),
    db.university.findMany({
      where: { visibility: "live" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  if (!post) notFound();
  const en = post.translations[0];
  const live = post.visibility === "live";
  const cover = post.cover ? readVariants(post.cover.variants) : null;
  const coverPath = cover?.card?.path ?? cover?.full?.path;
  const alt = (post.cover?.altI18n as { en?: string } | null)?.en ?? "";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/admin/content/blog"
            className="text-sm text-primary-700 hover:underline"
          >
            ← Blog
          </Link>
          <h1 className="mt-1 text-xl font-bold">
            {en?.title ?? "Untitled article"}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            /blog/{post.slug} · {live ? "Live" : "Hidden"}
            {live && (
              <>
                {" · "}
                <a
                  href={`/blog/${post.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="text-primary-700 hover:underline"
                >
                  View on the site
                </a>
              </>
            )}
            {" · "}
            <Link
              href={historyHref("blog_post", post.id) as Route}
              className="text-primary-700 hover:underline"
            >
              History
            </Link>
          </p>
        </div>
        {!live && (
          <form action={deletePost}>
            <input type="hidden" name="id" value={post.id} />
            <button
              type="submit"
              className="min-h-11 rounded-md px-3 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              Delete article
            </button>
          </form>
        )}
      </div>

      <PostEditor
        id={post.id}
        live={live}
        defaults={{
          title: en?.title ?? "",
          slug: post.slug,
          categoryId: post.categoryId ?? "",
          excerpt: en?.excerpt ?? "",
          body: en?.body ?? "",
          authorName: post.authorName,
          seoTitle: en?.seoTitle ?? "",
          seoDescription: en?.seoDescription ?? "",
          universityIds: post.universities.map((u) => u.universityId),
        }}
        categories={categories.map((category) => ({
          id: category.id,
          name: category.translations[0]?.name ?? category.slug,
        }))}
        universities={universities}
        coverUrl={coverPath ? `/media/${coverPath}` : null}
        coverAlt={alt}
      />
    </div>
  );
}
