"use server";

import { randomUUID } from "node:crypto";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { audit } from "@/lib/audit/audit";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { sanitisePageBody } from "@/lib/content/sanitise-html";
import { db } from "@/lib/db";
import {
  imageProblem,
  mediaFilePath,
  readVariants,
  type StoredVariants,
} from "@/lib/media/image-rules";
import { makeVariants, readImage } from "@/lib/media/process-image";
import { removeMediaFiles, saveMediaFile } from "@/lib/media/storage";
import { slugify } from "@/lib/slug";

import { type PostField, parsePost, publishProblem } from "./blog-rules";

/**
 * Writing the blog in the admin panel (BLOG-01…04). Anyone who may edit
 * content ("content.write"), checked here every time. Articles start hidden;
 * publishing checks there is a real article to show. Every change goes in
 * the activity log.
 */

export type BlogState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | {
      status: "error";
      message: string;
      errors?: Partial<Record<PostField, string>>;
    };

const NOT_ALLOWED: BlogState = {
  status: "error",
  message: "You can't edit the blog.",
};
const GONE: BlogState = {
  status: "error",
  message: "That article no longer exists. Reload the page.",
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function refresh(postId?: string) {
  revalidatePath("/admin/content/blog");
  if (postId) revalidatePath(`/admin/content/blog/${postId}`);
  revalidatePath("/[locale]/blog", "layout");
}

const DEFAULT_AUTHOR = "College Suggester team";

/** A new, hidden article with just a title; the editor opens next. */
export async function createPost(formData: FormData): Promise<void> {
  const user = await requireContentEditor();
  if (!user) redirect("/admin");
  const title = text(formData, "title").slice(0, 150) || "Untitled article";
  let slug = slugify(title).slice(0, 100) || "article";
  // A free address: "fees-2026", then "fees-2026-2"…
  for (
    let n = 2;
    await db.blogPost.findUnique({ where: { slug }, select: { id: true } });
    n++
  ) {
    slug = `${slugify(title).slice(0, 100) || "article"}-${n}`;
  }
  const post = await db.blogPost.create({
    data: {
      slug,
      authorId: user.id,
      authorName: DEFAULT_AUTHOR,
      translations: { create: { locale: "en", title, body: "" } },
    },
    select: { id: true },
  });
  await audit({
    action: "blog.create",
    entityType: "blog_post",
    entityId: post.id,
    entityLabel: title,
    summary: `Started a blog article: ${title}.`,
  });
  refresh();
  redirect(`/admin/content/blog/${post.id}` as Route);
}

export async function savePost(
  _previous: BlogState,
  formData: FormData,
): Promise<BlogState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = text(formData, "id");
  const post = await db.blogPost.findUnique({
    where: { id },
    select: { id: true, visibility: true },
  });
  if (!post) return GONE;

  const parsed = parsePost({
    title: formData.get("title"),
    slug: formData.get("slug"),
    categoryId: formData.get("categoryId"),
    excerpt: formData.get("excerpt"),
    body: formData.get("body"),
    authorName: formData.get("authorName"),
    seoTitle: formData.get("seoTitle"),
    seoDescription: formData.get("seoDescription"),
    universityIds: formData.getAll("universityIds"),
  });
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      errors: parsed.errors,
    };
  }
  const values = parsed.values;
  const body = sanitisePageBody(values.body);

  // A live article stays a real article.
  if (post.visibility === "live") {
    const problem = publishProblem({ title: values.title, body });
    if (problem) {
      return {
        status: "error",
        message: `${problem} Or hide the article first.`,
      };
    }
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.blogPost.update({
        where: { id },
        data: {
          slug: values.slug,
          categoryId: values.categoryId,
          authorName: values.authorName,
        },
      });
      const translation = {
        title: values.title,
        excerpt: values.excerpt,
        body,
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
      };
      await tx.blogPostTranslation.upsert({
        where: { postId_locale: { postId: id, locale: "en" } },
        create: { postId: id, locale: "en", ...translation },
        update: translation,
      });
      await tx.blogPostUniversity.deleteMany({ where: { postId: id } });
      if (values.universityIds.length) {
        await tx.blogPostUniversity.createMany({
          data: values.universityIds.map((universityId, sortOrder) => ({
            postId: id,
            universityId,
            sortOrder,
          })),
        });
      }
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "P2002") {
      return {
        status: "error",
        message: "Please fix the highlighted fields.",
        errors: { slug: "Another article already uses this address." },
      };
    }
    if (code === "P2003") {
      return {
        status: "error",
        message:
          "A chosen category or university no longer exists. Reload the page.",
      };
    }
    throw error;
  }

  await audit({
    action: "blog.update",
    entityType: "blog_post",
    entityId: id,
    entityLabel: values.title,
    summary: `Edited the blog article: ${values.title}.`,
  });
  refresh(id);
  return { status: "saved", message: "Saved." };
}

/** Publish (if it is a real article) or hide. */
export async function setPostVisibility(
  _previous: BlogState,
  formData: FormData,
): Promise<BlogState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = text(formData, "id");
  const publish = text(formData, "visibility") === "live";
  const post = await db.blogPost.findUnique({
    where: { id },
    select: {
      publishedAt: true,
      slug: true,
      translations: {
        where: { locale: "en" },
        select: { title: true, body: true },
      },
    },
  });
  if (!post) return GONE;
  const en = post.translations[0];
  if (publish) {
    const problem = publishProblem({
      title: en?.title ?? null,
      body: en?.body ?? null,
    });
    if (problem) return { status: "error", message: problem };
  }
  await db.blogPost.update({
    where: { id },
    data: publish
      ? { visibility: "live", publishedAt: post.publishedAt ?? new Date() }
      : { visibility: "hidden" },
  });
  await audit({
    action: publish ? "blog.publish" : "blog.hide",
    entityType: "blog_post",
    entityId: id,
    entityLabel: en?.title ?? post.slug,
    summary: `${publish ? "Published" : "Hid"} the blog article: ${en?.title ?? post.slug}.`,
  });
  refresh(id);
  return {
    status: "saved",
    message: publish
      ? `Published at /blog/${post.slug}.`
      : "Hidden from the site.",
  };
}

/** Deletes a hidden article for good (a live one is hidden first). */
export async function deletePost(formData: FormData): Promise<void> {
  if (!(await requireContentEditor())) redirect("/admin");
  const id = text(formData, "id");
  const post = await db.blogPost.findUnique({
    where: { id },
    select: {
      visibility: true,
      slug: true,
      cover: { select: { id: true, variants: true } },
    },
  });
  if (!post || post.visibility === "live") {
    redirect(`/admin/content/blog/${id}` as Route);
  }
  await db.blogPost.delete({ where: { id } });
  if (post.cover) {
    await db.media.delete({ where: { id: post.cover.id } }).catch(() => {});
    await removeMediaFiles(
      Object.values(readVariants(post.cover.variants)).map((v) => v.path),
    );
  }
  await audit({
    action: "blog.delete",
    entityType: "blog_post",
    entityId: id,
    entityLabel: post.slug,
    summary: `Deleted the hidden blog article /blog/${post.slug}.`,
  });
  refresh();
  redirect("/admin/content/blog");
}

/** The article's cover photo, as card, page and share image. */
export async function uploadCover(
  _previous: BlogState,
  formData: FormData,
): Promise<BlogState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = text(formData, "id");
  const post = await db.blogPost.findUnique({
    where: { id },
    select: { cover: { select: { id: true, variants: true } } },
  });
  if (!post) return GONE;

  const alt = text(formData, "alt");
  if (alt.length < 3 || alt.length > 150) {
    return {
      status: "error",
      message: "Describe the photo in a few words (up to 150 characters).",
    };
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Choose an image to upload." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const problem = imageProblem(await readImage(buffer), "other");
  if (problem) return { status: "error", message: problem };

  const mediaId = randomUUID();
  const made = await makeVariants(buffer, "other");
  const now = new Date();
  const variants: StoredVariants = {};
  for (const variant of made) {
    const filePath = mediaFilePath(mediaId, variant.variant, now);
    await saveMediaFile(filePath, variant.data);
    variants[variant.variant] = { path: filePath, width: variant.width };
  }
  const full = made.find((variant) => variant.variant === "full")!;

  try {
    await db.$transaction(async (tx) => {
      await tx.media.create({
        data: {
          id: mediaId,
          kind: "blog",
          filePath: variants.full!.path,
          mime: "image/webp",
          sizeBytes: full.data.byteLength,
          width: full.width,
          height: full.height,
          variants,
          altI18n: { en: alt },
        },
      });
      await tx.blogPost.update({
        where: { id },
        data: { coverMediaId: mediaId },
      });
      if (post.cover) await tx.media.delete({ where: { id: post.cover.id } });
    });
  } catch (error) {
    await removeMediaFiles(Object.values(variants).map((v) => v.path));
    throw error;
  }
  // The old photo's files go only once the new one is saved.
  if (post.cover) {
    await removeMediaFiles(
      Object.values(readVariants(post.cover.variants)).map((v) => v.path),
    );
  }
  await audit({
    action: "blog.cover",
    entityType: "blog_post",
    entityId: id,
    summary: "Changed a blog article's cover photo.",
  });
  refresh(id);
  return { status: "saved", message: "Cover photo saved." };
}

/** A new category, from its name. */
export async function createCategory(
  _previous: BlogState,
  formData: FormData,
): Promise<BlogState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const name = text(formData, "name");
  if (name.length < 2 || name.length > 80) {
    return {
      status: "error",
      message: "Enter a category name (2 to 80 characters).",
    };
  }
  const slug = slugify(name).slice(0, 80);
  if (!slug)
    return { status: "error", message: "Use letters or numbers in the name." };
  try {
    await db.blogCategory.create({
      data: { slug, translations: { create: { locale: "en", name } } },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return {
        status: "error",
        message: "A category with this name already exists.",
      };
    }
    throw error;
  }
  await audit({
    action: "blog.category_create",
    entityType: "blog_post",
    entityLabel: name,
    summary: `Added the blog category ${name}.`,
  });
  refresh();
  return { status: "saved", message: `Added ${name}.` };
}

/** Removes a category; its articles stay, without a category. */
export async function deleteCategory(formData: FormData): Promise<void> {
  if (!(await requireContentEditor())) redirect("/admin");
  const slug = text(formData, "slug");
  const removed = await db.blogCategory.deleteMany({ where: { slug } });
  if (removed.count) {
    await audit({
      action: "blog.category_delete",
      entityType: "blog_post",
      entityLabel: slug,
      summary: `Removed the blog category ${slug}; its articles have no category now.`,
    });
  }
  refresh();
  redirect("/admin/content/blog");
}
