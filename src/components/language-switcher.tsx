"use client";

import { useLocale, useTranslations } from "next-intl";

import { GlobeIcon } from "@/components/icons/globe-icon";
import { languageNames } from "@/i18n/languages";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/cn";

/**
 * Plain links (not a script-only menu), so the switcher works without
 * JavaScript and search engines can follow every language. Each name is shown
 * in its own script with the matching lang attribute, so the right font is used.
 *
 * - "inline" lists all four languages: the mobile menu, where there is room.
 * - "menu" folds them into a native disclosure: the desktop header. <details>
 *   is used rather than a scripted dropdown so it still opens with keyboard
 *   only and before JavaScript loads.
 */
type LanguageSwitcherProps = {
  variant?: "inline" | "menu";
  className?: string;
};

export function LanguageSwitcher({
  variant = "inline",
  className,
}: LanguageSwitcherProps) {
  const currentLocale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("LanguageSwitcher");

  const links = routing.locales.map((locale) => {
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
  });

  if (variant === "inline") {
    return (
      <nav
        aria-label={t("label")}
        className={cn("flex flex-wrap items-center gap-2", className)}
      >
        {links}
      </nav>
    );
  }

  return (
    <details
      data-testid="language-switcher"
      className={cn("group relative", className)}
    >
      <summary
        aria-label={t("current", { language: languageNames[currentLocale] })}
        className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-primary-50 hover:text-primary-700 [&::-webkit-details-marker]:hidden"
      >
        <GlobeIcon className="size-[18px]" />
        <span lang={currentLocale}>{languageNames[currentLocale]}</span>
        <span
          aria-hidden="true"
          className="text-xs transition-transform group-open:rotate-180"
        >
          ▾
        </span>
      </summary>
      <nav
        aria-label={t("label")}
        className="absolute inset-e-0 z-50 mt-1 flex w-max flex-col items-stretch gap-1 rounded-lg border border-gray-200 bg-white p-2 shadow-sm"
      >
        {links}
      </nav>
    </details>
  );
}
