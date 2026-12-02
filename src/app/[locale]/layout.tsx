import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { MobileStickyBar } from "@/components/layout/mobile-sticky-bar";
import {
  TrackingNoscript,
  TrackingScripts,
} from "@/components/tracking/tracking-scripts";
import { TrackingEvents } from "@/components/tracking/tracking-events";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";

import { fontVariables } from "../fonts";
import "../globals.css";

/**
 * Pages are rendered per request rather than at build time.
 *
 * The header, footer and menus come from the database, and the client expects
 * an edit in the admin panel to be live immediately ("everything dynamic",
 * ADM-07). Pre-rendering would freeze them into the build. Traffic is small and
 * the database is on the same server, so the cost is a couple of indexed
 * queries per page; Cloudflare caches the HTML in front of it.
 *
 * Worth revisiting when next-intl supports Next's Cache Components, which would
 * let us cache each page and clear it by tag when the admin saves.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: siteConfig.name, template: `%s | ${siteConfig.name}` },
    description: t("description"),
    // Link previews (WhatsApp, Facebook, LinkedIn) and Twitter/X cards.
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      locale,
      title: siteConfig.name,
      description: t("description"),
      images: [
        {
          url: siteConfig.logo.path,
          width: siteConfig.logo.width,
          height: siteConfig.logo.height,
          alt: siteConfig.name,
        },
      ],
    },
    twitter: {
      card: "summary",
      title: siteConfig.name,
      description: t("description"),
      images: [siteConfig.logo.path],
    },
    // A staging site is never indexed (it is also behind a password).
    ...(process.env.SITE_NOINDEX === "1"
      ? { robots: { index: false, follow: false } }
      : {}),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const t = await getTranslations("Layout");

  return (
    <html lang={locale} className={`${fontVariables} antialiased`}>
      <body className="flex min-h-dvh flex-col bg-surface">
        <TrackingNoscript />
        <TrackingScripts />
        <TrackingEvents />
        <NextIntlClientProvider>
          {/* First stop for keyboard and screen-reader users (WCAG 2.4.1). */}
          <a
            href="#main-content"
            className="sr-only z-50 rounded-md bg-primary-700 px-4 py-2 font-medium text-white focus:not-sr-only focus:absolute focus:inset-s-4 focus:top-4"
          >
            {t("skipToContent")}
          </a>
          <SiteHeader locale={locale} />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter locale={locale} />
          <MobileStickyBar />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
