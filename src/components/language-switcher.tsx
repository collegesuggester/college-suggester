"use client";

import { useLocale, useTranslations } from "next-intl";

import { languageNames } from "@/i18n/languages";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/**
 * Plain links (not a script-only menu), so the switcher works without JavaScript
 * and search engines can follow every language. Each name is shown in its own
 * script with the matching lang attribute, so the right font is used.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const currentLocale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("LanguageSwitcher");

  return (
    <nav
      aria-label={t("label")}
      className={cn(
        "flex flex-wrap items-center justify-center gap-2",
        className,
      )}
    >
      {routing.locales.map((locale) => {
        const isCurrent = locale === currentLocale;
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors",
              isCurrent
                ? "bg-primary-700 text-white"
                : "bg-primary-50 text-primary-700 hover:bg-primary-100",
            )}
          >
            {languageNames[locale]}
          </Link>
        );
      })}
    </nav>
  );
}
