import { getTranslations } from "next-intl/server";

import { features } from "@/config/features";
import { Link } from "@/i18n/navigation";
import { formatPhone, telHref } from "@/lib/contact";
import { getMenu } from "@/lib/content/menus";
import type { MenuLink } from "@/lib/content/menu-tree";
import { getContactDetails } from "@/lib/content/site-settings";

import { LogoImage } from "./wordmark";

function FooterColumn({ title, links }: { title: string; links: MenuLink[] }) {
  if (links.length === 0) return null;

  return (
    <nav aria-label={title}>
      <h2 className="font-heading text-sm font-semibold tracking-wide text-white uppercase">
        {title}
      </h2>
      <ul className="mt-3 flex flex-col">
        {links.map((link) => (
          <li key={link.id}>
            <Link
              href={link.href}
              className="inline-flex min-h-11 items-center text-sm text-gray-300 transition-colors hover:text-white hover:underline"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Site footer (docs/05 §8.4, GLB-06). Three admin-managed link columns plus the
 * client's contact details; each part disappears when it has no content, so an
 * unfinished setting leaves a tidy footer rather than an empty heading.
 *
 * Social icons are left out until the client provides their real profile links
 * (docs/02 §4 question 9).
 */
export async function SiteFooter({ locale }: { locale: string }) {
  const [t, contact, quickLinks, important, support] = await Promise.all([
    getTranslations("Footer"),
    getContactDetails(),
    getMenu("footer_quick_links", locale),
    getMenu("footer_important", locale),
    getMenu("footer_support", locale),
  ]);

  const callUrl = telHref(contact.phone);
  const phoneLabel = formatPhone(contact.phone);

  return (
    <footer className="bg-navy-950 text-gray-300">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <span className="inline-block">
            <LogoImage className="h-12 sm:h-14" priority={false} />
          </span>
          <p className="mt-3 max-w-xs text-sm">{t("tagline")}</p>

          {(callUrl || contact.email || contact.address) && (
            <address className="mt-4 flex flex-col gap-1 text-sm not-italic">
              {callUrl && phoneLabel && (
                <a
                  href={callUrl}
                  className="inline-flex min-h-11 items-center transition-colors hover:text-white"
                >
                  {phoneLabel}
                </a>
              )}
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="inline-flex min-h-11 items-center transition-colors hover:text-white"
                >
                  {contact.email}
                </a>
              )}
              {contact.address && <span>{contact.address}</span>}
            </address>
          )}
        </div>

        <FooterColumn title={t("quickLinks")} links={quickLinks} />
        <FooterColumn title={t("important")} links={important} />
        <FooterColumn title={t("support")} links={support} />
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-6 text-sm">
          <p>{t("copyright", { year: new Date().getFullYear() })}</p>
          {features.partnerPortal && (
            <Link
              href="/join-as-partner"
              className="inline-flex min-h-11 items-center underline underline-offset-4 transition-colors hover:text-white"
            >
              {t("joinAsPartner")}
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
