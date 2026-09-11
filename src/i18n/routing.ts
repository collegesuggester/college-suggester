import { defineRouting } from "next-intl/routing";

/** Cookie that remembers a language the visitor explicitly chose. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/**
 * Language routing (docs/01 §2.18, docs/03 §1):
 * - English is the default and has no prefix: /universities
 * - Hindi, Bengali, Odia are prefixed: /hi/..., /bn/..., /or/...
 * Adding another language later = add it here + a messages/<locale>.json file
 * + its font (I18N-12).
 */
export const routing = defineRouting({
  locales: ["en", "hi", "bn", "or"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  // The browser's own language (Accept-Language) is never used to pick or
  // redirect (I18N-02). A remembered explicit choice is handled in src/proxy.ts.
  localeDetection: false,
  // Still written when the visitor switches language via our links; kept for a year.
  localeCookie: {
    name: LOCALE_COOKIE,
    maxAge: 60 * 60 * 24 * 365,
  },
});

export type Locale = (typeof routing.locales)[number];
