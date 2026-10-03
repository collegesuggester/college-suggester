/**
 * Blog articles (BLOG-01…04): what the admin form accepts, when an article
 * may go live, and small helpers for the pages. Messages are sentences for
 * the English-only admin. Pure, so every rule is tested.
 */
import { plainText } from "@/lib/content/page-schema";
import { slugify } from "@/lib/slug";
import { z } from "@/lib/zod";

/** Addresses the blog itself uses: /blog/category/… */
export const RESERVED_POST_SLUGS: ReadonlySet<string> = new Set([
  "category",
  "page",
  "feed",
]);

export const MAX_RELATED_UNIVERSITIES = 6;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const optionalText = (label: string, max: number) =>
  z.preprocess(
    (value) => {
      if (typeof value !== "string") return null;
      const trimmed = value.trim();
      return trimmed === "" ? null : trimmed;
    },
    z
      .string()
      .max(max, `${label} can be at most ${max} characters.`)
      .nullable(),
  );

const postSchema = z.object({
  title: z
    .string("Enter the title.")
    .trim()
    .min(5, "Enter a title of at least 5 characters.")
    .max(150, "The title can be at most 150 characters."),
  slug: z
    .string()
    .trim()
    .max(120, "The address can be at most 120 characters."),
  categoryId: z.preprocess(
    (value) => (typeof value === "string" && value !== "" ? value : null),
    z.string().regex(UUID, "Choose a category from the list.").nullable(),
  ),
  excerpt: optionalText("The summary", 300),
  body: z.preprocess(
    (value) => (typeof value === "string" ? value : ""),
    z
      .string()
      .max(100_000, "The article is too long (100,000 characters at most)."),
  ),
  authorName: z
    .string()
    .trim()
    .min(2, "Enter who wrote it, e.g. College Suggester team.")
    .max(80, "The byline can be at most 80 characters."),
  seoTitle: optionalText("The Google title", 70),
  seoDescription: optionalText("The Google description", 170),
  universityIds: z
    .array(z.string().regex(UUID, "Choose universities from the list."))
    .max(
      MAX_RELATED_UNIVERSITIES,
      `Choose at most ${MAX_RELATED_UNIVERSITIES} related universities.`,
    ),
});

export type PostValues = z.output<typeof postSchema>;
export type PostField = keyof PostValues;

export function parsePost(input: {
  title: unknown;
  slug: unknown;
  categoryId: unknown;
  excerpt: unknown;
  body: unknown;
  authorName: unknown;
  seoTitle: unknown;
  seoDescription: unknown;
  universityIds: unknown[];
}):
  | { ok: true; values: PostValues }
  | { ok: false; errors: Partial<Record<PostField, string>> } {
  const result = postSchema.safeParse({
    ...input,
    slug: typeof input.slug === "string" ? input.slug : "",
    universityIds: [...new Set(input.universityIds.filter((id) => id !== ""))],
  });
  if (!result.success) {
    const errors: Partial<Record<PostField, string>> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !(field in errors)) {
        errors[field as PostField] = issue.message;
      }
    }
    return { ok: false, errors };
  }
  // The address comes from the title unless the admin typed one.
  const slug = slugify(result.data.slug || result.data.title)
    .slice(0, 120)
    .replace(/-+$/, "");
  if (!slug) {
    return {
      ok: false,
      errors: { slug: "Enter an address using letters or numbers." },
    };
  }
  if (RESERVED_POST_SLUGS.has(slug)) {
    return {
      ok: false,
      errors: {
        slug: `“${slug}” is used by the blog itself. Choose another address.`,
      },
    };
  }
  return { ok: true, values: { ...result.data, slug } };
}

/** The fewest words a published article may have: a stub isn't an article. */
export const MIN_PUBLISH_WORDS = 150;

export function wordCount(html: string): number {
  const text = plainText(html);
  return text ? text.split(" ").length : 0;
}

/** Why an article can't be published yet, or null. */
export function publishProblem(post: {
  title: string | null;
  body: string | null;
}): string | null {
  if (!post.title) return "Give the article a title first.";
  const words = wordCount(post.body ?? "");
  if (words < MIN_PUBLISH_WORDS) {
    return `Write at least ${MIN_PUBLISH_WORDS} words before publishing (it has ${words}).`;
  }
  return null;
}

/** Minutes to read, at an easy 200 words a minute; never less than 1. */
export function readingMinutes(html: string): number {
  return Math.max(1, Math.round(wordCount(html) / 200));
}

/** The summary for lists: the admin's, or the article's first words. */
export function summaryOf(
  excerpt: string | null,
  body: string,
  max = 180,
): string {
  if (excerpt) return excerpt;
  const text = plainText(body);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,.;:]$/, "")}…`;
}

export const POSTS_PER_PAGE = 12;
