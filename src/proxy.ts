import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { buildCsp, createNonce } from "./lib/security/csp";
import { rememberedLocalePath } from "./i18n/remembered-locale";
import { LOCALE_COOKIE, routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/**
 * The staff and partner panels: English only, no language prefix, no
 * language routing. The student area is public-facing, so it has languages
 * like the rest of the site (/student, /hi/student…).
 */
const PANEL = /^\/(admin|partner)(\/|$)/;

/**
 * Runs before every page (Next.js 16 "proxy", formerly middleware).
 *
 * Security: every page gets a Content-Security-Policy with a fresh nonce
 * (src/lib/security/csp.ts). The nonce goes into the request headers too,
 * which is where Next.js reads it to mark its own scripts as trusted.
 *
 * Language rules (I18N-02, Google's advice for multilingual sites), public
 * pages only:
 * - the URL decides the language: /x is English, /hi/x is Hindi, ...
 * - a visitor's explicit choice (cookie written when they switch language) is
 *   remembered: opening an English address takes them to their language
 * - the browser's own language (Accept-Language) is never used
 *   (localeDetection: false), so search engines see every language at its own URL.
 */
export default function proxy(request: NextRequest) {
  // Form posts (server actions) render no new page: pass them through as
  // they are, so their body is never touched.
  if (request.method !== "GET" && request.method !== "HEAD") {
    return route(request, request, new Headers(request.headers));
  }

  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = route(
    request,
    new NextRequest(request, { headers: requestHeaders }),
    requestHeaders,
  );
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

function route(
  original: NextRequest,
  withNonce: NextRequest,
  requestHeaders: Headers,
): NextResponse {
  if (PANEL.test(original.nextUrl.pathname)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Only real page loads: never redirect the client router's background
  // requests (prefetch / revalidation), which would corrupt its cache.
  const fetchDest = original.headers.get("sec-fetch-dest");
  const isPageLoad =
    original.method === "GET" &&
    (fetchDest === null || fetchDest === "document");

  if (isPageLoad) {
    const target = rememberedLocalePath(
      original.nextUrl.pathname,
      original.cookies.get(LOCALE_COOKIE)?.value,
    );
    if (target) {
      const url = original.nextUrl.clone();
      url.pathname = target;
      return NextResponse.redirect(url, 307); // temporary: depends on the visitor
    }
  }

  // next-intl passes the request's headers on, nonce included.
  return handleI18nRouting(withNonce);
}

export const config = {
  // Every page. Skipped: API routes, Next.js internals and files with an
  // extension (images, fonts, robots.txt...), which run no scripts.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
