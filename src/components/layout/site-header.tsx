import type { Route } from "next";
import NextLink from "next/link";
import { getTranslations } from "next-intl/server";

import { PhoneIcon } from "@/components/icons/phone-icon";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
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
  "inline-flex min-h-11 items-center rounded-md px-2.5 text-[15px] font-medium whitespace-nowrap text-gray-700 transition-colors hover:bg-primary-50 hover:text-primary-700 2xl:px-3";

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
          className="inline-flex min-h-11 shrink-0 items-center rounded-md pe-2 text-ink"
        >
          <LogoImage />
        </Link>

        {links.length > 0 && (
          <nav
            aria-label={t("mainMenu")}
            className="hidden xl:ms-2 xl:block 2xl:ms-6"
          >
            <ul className="flex items-center">
              {links.map((link) => (
                <DesktopNavItem key={link.id} link={link} />
              ))}
            </ul>
          </nav>
        )}

        <div className="ms-auto flex items-center gap-2">
          <LanguageSwitcher variant="menu" className="hidden xl:block" />

          {callUrl && (
            // A round icon until there is room for the words (very wide
            // screens); the words stay for screen readers either way.
            <a
              href={callUrl}
              title={t("callNow")}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className:
                  "whitespace-nowrap max-2xl:size-9 max-2xl:px-0 max-xl:size-11",
              })}
            >
              <PhoneIcon className="size-[18px]" />
              <span className="max-2xl:sr-only">{t("callNow")}</span>
            </a>
          )}

          {whatsAppUrl && (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={t("whatsApp")}
              className={buttonVariants({
                variant: "whatsapp",
                size: "sm",
                className:
                  "hidden whitespace-nowrap max-2xl:size-9 max-2xl:px-0 xl:inline-flex",
              })}
            >
              <WhatsAppIcon className="size-[18px]" />
              <span className="max-2xl:sr-only">{t("whatsApp")}</span>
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
                    className: "hidden xl:inline-flex",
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
                    className: "hidden xl:inline-flex",
                  })}
                >
                  {t("login")}
                </Link>
              )}
              {showJoin && (
                <Link
                  href="/join-as-partner"
                  // Very wide screens only, where it fits: on phones it is in
                  // the menu, and the footer invites counsellors on every page.
                  className="hidden text-sm font-medium whitespace-nowrap text-primary-700 underline underline-offset-4 2xl:inline"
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
            className="xl:hidden"
          />
        </div>
      </div>
    </header>
  );
}
