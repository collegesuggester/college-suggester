import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { rememberedLocalePath } from "./i18n/remembered-locale";
import { LOCALE_COOKIE, routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/**
 * Runs before public pages (Next.js 16 "proxy", formerly middleware).
 *
 * Language rules (I18N-02, Google's advice for multilingual sites):
 * - the URL decides the language: /x is English, /hi/x is Hindi, ...
 * - a visitor's explicit choice (cookie written when they switch language) is
 *   remembered: opening an English address takes them to their language
 * - the browser's own language (Accept-Language) is never used
 *   (localeDetection: false), so search engines see every language at its own URL.
 */
export default function proxy(request: NextRequest) {
  // Only real page loads: never redirect the client router's background
  // requests (prefetch / revalidation), which would corrupt its cache.
  const fetchDest = request.headers.get("sec-fetch-dest");
  const isPageLoad =
    request.method === "GET" &&
    (fetchDest === null || fetchDest === "document");

  if (isPageLoad) {
    const target = rememberedLocalePath(
      request.nextUrl.pathname,
      request.cookies.get(LOCALE_COOKIE)?.value,
    );
    if (target) {
      const url = request.nextUrl.clone();
      url.pathname = target;
      return NextResponse.redirect(url, 307); // temporary: depends on the visitor
    }
  }

  return handleI18nRouting(request);
}

export const config = {
  // Public pages only. Skipped: API routes, Next.js internals, files with an
  // extension (images, fonts, robots.txt...), and the logged-in areas
  // (/admin, /partner, /student) which have no language prefix.
  matcher: ["/((?!api|_next|_vercel|admin|partner|student|.*\\..*).*)"],
};
