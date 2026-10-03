import { CalendarDays, Clock } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { BlogCard as CardData } from "@/lib/blog/blog";
import { mediaUrl, srcSetFor } from "@/lib/media/image-rules";

/** One article in a list: cover, category, title, summary, date, minutes. */
export function BlogCard({
  post,
  locale,
  headingLevel = "h2",
}: {
  post: CardData;
  locale: string;
  headingLevel?: "h2" | "h3";
}) {
  const t = useTranslations("Blog");
  const Heading = headingLevel;
  const date = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(post.publishedAt);
  const cover = post.cover?.card ?? post.cover?.full;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-lift">
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- our own resized files, with srcset
        <img
          src={mediaUrl(cover.path)}
          srcSet={post.cover ? srcSetFor(post.cover) : undefined}
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
          alt={post.coverAlt}
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
      ) : (
        <div aria-hidden="true" className="aspect-video w-full bg-hero" />
      )}
      <div className="flex flex-1 flex-col p-5">
        {post.category && (
          <p className="text-xs font-semibold tracking-wide text-primary-700 uppercase">
            {post.category.name}
          </p>
        )}
        <Heading className="mt-1 text-lg leading-snug font-bold text-ink">
          <Link
            href={`/blog/${post.slug}`}
            className="group-hover:text-primary-700 after:absolute after:inset-0"
          >
            {post.title}
          </Link>
        </Heading>
        <p className="mt-2 flex-1 text-sm text-gray-600">{post.summary}</p>
        <p className="mt-4 flex flex-wrap items-center gap-3 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1">
            <CalendarDays aria-hidden="true" className="size-3.5" />
            <time dateTime={post.publishedAt.toISOString()}>{date}</time>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden="true" className="size-3.5" />
            {t("minutes", { count: post.minutes })}
          </span>
        </p>
      </div>
    </article>
  );
}
