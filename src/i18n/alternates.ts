import { routing, type Locale } from "./routing";

/**
 * Path of a page in a given language, e.g. ("hi", "/universities") -> "/hi/universities".
 * English (the default) has no prefix.
 */
export function localizedPath(locale: Locale, pathname: string): string {
  const path = pathname === "/" ? "" : pathname;
  if (locale === routing.defaultLocale) {
    return path || "/";
  }
  return `/${locale}${path}`;
}

/**
 * hreflang alternates for a page, used in generateMetadata:
 * { en: "/x", hi: "/hi/x", bn: "/bn/x", or: "/or/x", "x-default": "/x" }.
 * Relative URLs are made absolute by metadataBase.
 */
export function languageAlternates(pathname: string): Record<string, string> {
  const alternates: Record<string, string> = {};
  for (const locale of routing.locales) {
    alternates[locale] = localizedPath(locale, pathname);
  }
  alternates["x-default"] = localizedPath(routing.defaultLocale, pathname);
  return alternates;
}
