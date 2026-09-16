import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";

import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getContentPage } from "@/lib/content/pages";

/**
 * Pages the client writes: About, Contact, Privacy, Terms, Refund, Disclaimer
 * (docs/03 pages 23–26). They live at the top level — `/privacy-policy`, not
 * `/pages/privacy-policy` — which is what people and payment gateways expect.
 *
 * Anything else inside a language is a real 404 in that language.
 */
async function load(rest: string[], locale: string) {
  // Only single-segment addresses are pages; deeper paths belong to features.
  if (rest.length !== 1) return null;
  const slug = rest[0];
  return slug ? getContentPage(slug, locale) : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/[...rest]">): Promise<Metadata> {
  const { locale, rest } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const page = await load(rest, locale);
  if (!page) return {};

  const path = `/${page.slug}`;
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription,
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

export default async function ContentPageRoute({
  params,
}: PageProps<"/[locale]/[...rest]">) {
  const { locale, rest } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const page = await load(rest, locale);
  if (!page) {
    notFound();
  }

  return (
    <article className="container-page py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">{page.title}</h1>
      {/*
       * The body is rich text the client wrote in the admin panel. It is
       * sanitised on the way out as well as on the way in — see
       * src/lib/content/sanitise-html.ts.
       */}
      <div
        className="prose-page mt-6 max-w-2xl"
        dangerouslySetInnerHTML={{ __html: page.body }}
      />
    </article>
  );
}
