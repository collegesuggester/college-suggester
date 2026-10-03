import { CalendarDays, Clock } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BlogCard } from "@/components/blog/blog-card";
import { UniversityCard } from "@/components/catalogue/university-card";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { JsonLd } from "@/components/seo/json-ld";
import { siteConfig } from "@/config/site";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getLivePost } from "@/lib/blog/blog";
import { mediaUrl, srcSetFor } from "@/lib/media/image-rules";
import { articleLd, breadcrumbLd } from "@/lib/seo/json-ld";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const post = await getLivePost(slug, locale);
  if (!post) return {};
  const path = `/blog/${slug}`;
  const image = post.cover?.full ?? post.cover?.card;
  return {
    title: post.seoTitle ?? post.title,
    description: post.seoDescription ?? post.summary,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.summary,
      publishedTime: post.publishedAt.toISOString(),
      ...(image
        ? { images: [{ url: mediaUrl(image.path), alt: post.coverAlt }] }
        : {}),
    },
  };
}

/**
 * One article (BLOG-01…04): the text, related universities, and the free
 * counselling form at the end, recorded with the article as its source.
 */
export default async function BlogPostPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/[slug]">) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const post = await getLivePost(slug, locale);
  if (!post) notFound();

  const t = await getTranslations("Blog");
  const base = siteConfig.url.replace(/\/$/, "");
  const here = `${base}${localizedPath(locale, `/blog/${slug}`)}`;
  const date = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "long",
    timeZone: "Asia/Kolkata",
  }).format(post.publishedAt);
  const cover = post.cover?.full ?? post.cover?.card;

  return (
    <>
      <JsonLd
        data={articleLd({
          headline: post.title,
          url: here,
          description: post.summary,
          imageUrl: cover ? `${base}${mediaUrl(cover.path)}` : null,
          datePublished: post.publishedAt,
          dateModified: post.updatedAt,
          authorName: post.authorName,
          publisherName: siteConfig.name,
        })}
      />
      <JsonLd
        data={breadcrumbLd([
          {
            name: siteConfig.name,
            url: `${base}${localizedPath(locale, "/")}`,
          },
          { name: t("title"), url: `${base}${localizedPath(locale, "/blog")}` },
          { name: post.title, url: here },
        ])}
      />

      <article className="container-page max-w-3xl py-10">
        <nav aria-label={t("breadcrumb")} className="text-sm">
          <Link href="/blog" className="text-primary-700 hover:underline">
            {t("title")}
          </Link>
          {post.category && (
            <>
              <span aria-hidden="true" className="mx-2 text-gray-400">
                /
              </span>
              <Link
                href={`/blog/category/${post.category.slug}`}
                className="text-primary-700 hover:underline"
              >
                {post.category.name}
              </Link>
            </>
          )}
        </nav>
        <h1 className="mt-3 text-3xl leading-tight font-bold text-ink sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
          <span>{post.authorName}</span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays aria-hidden="true" className="size-4" />
            <time dateTime={post.publishedAt.toISOString()}>{date}</time>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden="true" className="size-4" />
            {t("minutes", { count: post.minutes })}
          </span>
        </p>
        {cover && post.cover && (
          // eslint-disable-next-line @next/next/no-img-element -- our own resized files, with srcset
          <img
            src={mediaUrl(cover.path)}
            srcSet={srcSetFor(post.cover)}
            sizes="(min-width: 768px) 720px, 100vw"
            alt={post.coverAlt}
            className="mt-6 aspect-video w-full rounded-2xl object-cover"
          />
        )}
        {/* Cleaned on save and again here (sanitise-html.ts). */}
        <div
          className="prose-page mt-8 text-[17px] leading-relaxed"
          dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
        />
      </article>

      {post.universities.length > 0 && (
        <section
          aria-labelledby="related-heading"
          className="bg-surface-alt py-10"
        >
          <div className="container-page">
            <h2 id="related-heading" className="text-2xl font-bold">
              {t("relatedUniversities")}
            </h2>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {post.universities.map((university) => (
                <li key={university.slug}>
                  <UniversityCard university={university} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* The free counselling form, with this article as its source (BLOG-04). */}
      <section
        id="enquire"
        className="relative isolate scroll-mt-32 overflow-hidden text-white bg-hero"
      >
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div className="container-page grid gap-8 py-12 lg:grid-cols-[1fr_460px] lg:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              {t("ctaTitle")}
            </h2>
            <span
              aria-hidden="true"
              className="mt-4 block h-1.5 w-20 rounded-full bg-linear-to-r from-gold-300 to-gold-500"
            />
            <p className="mt-4 max-w-md text-primary-100">{t("ctaBody")}</p>
          </div>
          <EnquirySection
            locale={locale}
            formType="inquiry"
            sourcePage={`/blog/${slug}`}
            searchParams={await searchParams}
            className="border-0 border-t-4 border-t-gold-400 shadow-xl"
          />
        </div>
      </section>

      {post.more.length > 0 && (
        <section
          aria-labelledby="more-heading"
          className="container-page py-12"
        >
          <h2 id="more-heading" className="text-2xl font-bold">
            {t("moreArticles")}
          </h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {post.more.map((more) => (
              <li key={more.slug}>
                <BlogCard post={more} locale={locale} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
