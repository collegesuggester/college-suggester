import { hasLocale } from "next-intl";

import { localizedPath } from "./alternates";
import { routing } from "./routing";

/**
 * Where to send a visitor who opens an English (unprefixed) address but has
 * previously chosen another language. Returns null when no redirect is needed.
 *
 * - No cookie, or English chosen          -> null (stay)
 * - Address already names a language      -> null (the URL always wins)
 * - Hindi chosen, opens "/universities"   -> "/hi/universities"
 */
export function rememberedLocalePath(
  pathname: string,
  cookieLocale: string | undefined,
): string | null {
  if (!cookieLocale || cookieLocale === routing.defaultLocale) return null;
  if (!hasLocale(routing.locales, cookieLocale)) return null;

  const firstSegment = pathname.split("/")[1];
  if (firstSegment && hasLocale(routing.locales, firstSegment)) return null;

  return localizedPath(cookieLocale, pathname);
}
