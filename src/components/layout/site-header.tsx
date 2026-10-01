import type { Route } from "next";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";

import { PhoneIcon } from "@/components/icons/phone-icon";
import { LanguageSwitcher } from "@/components/language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { features } from "@/config/features";
import { localizedPath } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { homePathFor } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { telHref, whatsAppHref } from "@/lib/contact";
import { getMenu } from "@/lib/content/menus";
import type { MenuLink } from "@/lib/content/menu-tree";
import { getContactDetails } from "@/lib/content/site-settings";

import { MobileNav } from "./mobile-nav";
import { LogoImage } from "./wordmark";

const linkClasses =
  "inline-flex min-h-11 items-center rounded-md px-3 text-[15px] font-medium text-gray-700 transition-colors hover:bg-primary-50 hover:text-primary-700";

/**
 * A top-level menu entry. Entries with children open a native disclosure, so
 * submenus work with the keyboard and before JavaScript loads.
 */
function DesktopNavItem({ link }: { link: MenuLink }) {
  if (link.children.length === 0) {
    return (
      <li>
        <Link href={link.href} className={linkClasses}>
          {link.label}
        </Link>
      </li>
    );
  }

  return (
    <li>
      <details className="group relative">
        <summary
          className={`${linkClasses} cursor-pointer list-none gap-1 [&::-webkit-details-marker]:hidden`}
        >
          {link.label}
          <span
            aria-hidden="true"
            className="text-xs transition-transform group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <ul className="absolute inset-s-0 z-50 mt-1 flex w-max min-w-48 flex-col rounded-lg border border-gray-200 bg-white p-2 shadow-sm">
          {link.children.map((child) => (
            <li key={child.id}>
              <Link href={child.href} className={`${linkClasses} w-full`}>
                {child.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/**
 * Site header (docs/05 §8.4, GLB-01). Menu links and the phone numbers come
 * from the database, so the client changes them in the admin panel; a number
 * the client hasn't provided yet simply doesn't render as a button (TRUST-04).
 *
 * Someone signed in sees "My dashboard" (their own area) instead of Login.
 */
export async function SiteHeader({ locale }: { locale: Locale }) {
  const [t, links, contact, user] = await Promise.all([
    getTranslations("Header"),
    getMenu("header", locale),
    getContactDetails(),
    getSignedInUser(),
  ]);

  const callUrl = telHref(contact.phone);
  const whatsAppUrl = whatsAppHref(contact.whatsapp);
  // The student area is in the visitor's language; the panels are English only.
  const dashboardHref = user
    ? user.role === "student"
      ? localizedPath(locale, "/student")
      : homePathFor(user.role)
    : null;
  // A partner or staff member has no use for the partner sign-up.
  const showJoin = !user || user.role === "student";

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
      <div className="mx-auto flex min-h-[72px] w-full max-w-[1920px] items-center gap-2 px-4 md:px-6 lg:px-10">
        <Link
          href="/"
          aria-label={t("home")}
          className="inline-flex min-h-11 items-center rounded-md pe-2 text-ink"
        >
          <LogoImage />
        </Link>

        {links.length > 0 && (
          <nav aria-label={t("mainMenu")} className="hidden lg:ms-6 lg:block">
            <ul className="flex items-center">
              {links.map((link) => (
                <DesktopNavItem key={link.id} link={link} />
              ))}
            </ul>
          </nav>
        )}

        <div className="ms-auto flex items-center gap-2">
          <LanguageSwitcher variant="menu" className="hidden lg:block" />

          {callUrl && (
            <a
              href={callUrl}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "max-lg:size-11 max-lg:px-0",
              })}
            >
              <PhoneIcon className="size-[18px]" />
              <span className="max-lg:sr-only">{t("callNow")}</span>
            </a>
          )}

          {whatsAppUrl && (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "whatsapp",
                size: "sm",
                className: "hidden lg:inline-flex",
              })}
            >
              {t("whatsApp")}
            </a>
          )}

          {features.partnerPortal && (
            <>
              {dashboardHref ? (
                <NextLink
                  href={dashboardHref as Route}
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "hidden lg:inline-flex",
                  })}
                >
                  {t("myDashboard")}
                </NextLink>
              ) : (
                <Link
                  href="/login"
                  className={buttonVariants({
                    variant: "primary",
                    size: "sm",
                    className: "hidden lg:inline-flex",
                  })}
                >
                  {t("login")}
                </Link>
              )}
              {showJoin && (
                <Link
                  href="/join-as-partner"
                  className="hidden text-sm font-medium text-primary-700 underline underline-offset-4 lg:inline"
                >
                  {t("joinAsPartner")}
                </Link>
              )}
            </>
          )}

          <MobileNav
            links={links}
            callUrl={callUrl}
            whatsAppUrl={whatsAppUrl}
            dashboardHref={dashboardHref}
            showJoin={showJoin}
            className="lg:hidden"
          />
        </div>
      </div>
    </header>
  );
}
