import {
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  Handshake,
  Mail,
  MapPin,
  PhoneCall,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ComponentType, ReactNode, SVGProps } from "react";

import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { features } from "@/config/features";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { formatPhone, telHref, whatsAppHref } from "@/lib/contact";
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
      <span
        aria-hidden="true"
        className="mt-2 block h-0.5 w-8 rounded-full bg-gold-400"
      />
      <ul className="mt-3 flex flex-col">
        {links.map((link) => (
          <li key={link.id}>
            <Link
              href={link.href}
              className="group inline-flex min-h-10 items-center gap-1.5 text-sm text-gray-300 transition-colors hover:text-white"
            >
              <ChevronRight
                aria-hidden="true"
                className="size-3.5 text-gold-400/70 transition-transform group-hover:translate-x-0.5 group-hover:text-gold-300"
              />
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

type ContactCard = {
  icon: LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: ReactNode;
  href: string;
  tile: string;
  external?: boolean;
  action?: string;
};

/**
 * Site footer (docs/05 §8.4, GLB-06).
 *
 * Top: one card per way to reach the client (call, WhatsApp, email, the
 * office with a directions link), straight from Settings → Contact details.
 * Then the brand, an invitation to counsellors, and the three admin-managed
 * link columns; then the copyright and a way back to the top.
 *
 * Everything that depends on a setting disappears while it is empty, so an
 * unfinished setting leaves a tidy footer and never a dead button
 * (TRUST-04). Taps on Call and WhatsApp are counted by the site-wide
 * listener (TRK-02). Social icons wait for the client's real profile links.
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
  const chatUrl = whatsAppHref(contact.whatsapp);
  const address = contact.address?.trim() || null;

  const cards: ContactCard[] = [];
  if (callUrl) {
    cards.push({
      icon: PhoneCall,
      label: t("callUs"),
      value: formatPhone(contact.phone) ?? "",
      href: callUrl,
      tile: "bg-primary-500/20 text-primary-200",
    });
  }
  if (chatUrl) {
    cards.push({
      icon: WhatsAppIcon,
      label: t("whatsAppUs"),
      value: formatPhone(contact.whatsapp) ?? "",
      href: chatUrl,
      tile: "bg-green-500/20 text-green-100",
      external: true,
    });
  }
  if (contact.email) {
    // Where a narrow card has to wrap the address, it wraps before the "@".
    const at = contact.email.indexOf("@");
    cards.push({
      icon: Mail,
      label: t("emailUs"),
      value:
        at > 0 ? (
          <>
            {contact.email.slice(0, at)}
            <wbr />
            {contact.email.slice(at)}
          </>
        ) : (
          contact.email
        ),
      href: `mailto:${contact.email}`,
      tile: "bg-violet-500/20 text-violet-100",
    });
  }
  if (address) {
    cards.push({
      icon: MapPin,
      label: t("visitUs"),
      value: address,
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
      tile: "bg-gold-400/20 text-gold-300",
      external: true,
      action: t("getDirections"),
    });
  }

  return (
    <footer className="relative isolate overflow-hidden bg-navy-950 text-gray-300">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/3 -z-10 size-[36rem] rounded-full bg-primary-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="h-1 bg-linear-to-r from-primary-600 via-gold-400 to-primary-600"
      />

      {cards.length > 0 && (
        <section
          aria-labelledby="footer-contact-heading"
          className="mx-auto w-full max-w-[88rem] px-4 pt-12 sm:px-6 lg:px-10"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="footer-contact-heading"
                className="font-heading text-2xl font-bold text-white"
              >
                {t("contactTitle")}
              </h2>
              <p className="mt-1 text-sm text-primary-100">
                {t("contactIntro")}
              </p>
            </div>
          </div>
          <address className="mt-6 not-italic">
            <ul
              className={cn(
                "grid gap-3 sm:grid-cols-2",
                cards.length >= 4 && "lg:grid-cols-4",
                cards.length === 3 && "lg:grid-cols-3",
              )}
            >
              {cards.map(
                ({
                  icon: Icon,
                  label,
                  value,
                  href,
                  tile,
                  external,
                  action,
                }) => (
                  <li key={label}>
                    <a
                      href={href}
                      {...(external
                        ? { target: "_blank", rel: "noopener noreferrer" }
                        : {})}
                      className="group flex h-full items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:border-gold-300/40 hover:bg-white/[0.08]"
                    >
                      <span
                        className={cn(
                          "flex size-12 shrink-0 items-center justify-center rounded-xl ring-1 ring-white/10",
                          tile,
                        )}
                      >
                        <Icon aria-hidden="true" className="size-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold tracking-wider text-gold-300 uppercase">
                          {label}
                        </span>
                        <span className="mt-1 block font-semibold break-words text-white">
                          {value}
                        </span>
                        {action && (
                          <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-200 group-hover:text-white">
                            {action}
                            <ArrowUpRight
                              aria-hidden="true"
                              className="size-4"
                            />
                          </span>
                        )}
                      </span>
                    </a>
                  </li>
                ),
              )}
            </ul>
          </address>
        </section>
      )}

      <div className="mx-auto grid w-full max-w-[88rem] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-10">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link
            href="/"
            className="inline-flex rounded-2xl bg-white px-3 py-2 shadow-lg ring-1 ring-white/20"
          >
            <LogoImage className="h-11 sm:h-12" priority={false} />
          </Link>
          <p className="mt-4 max-w-sm font-medium text-white">{t("tagline")}</p>
          <p className="mt-2 max-w-sm text-sm text-gray-400">{t("about")}</p>

          {features.partnerPortal && (
            <Link
              href="/join-as-partner"
              className="group mt-6 flex max-w-sm flex-wrap items-center gap-3 rounded-2xl border border-gold-300/30 bg-gold-400/10 p-4 transition-colors hover:bg-gold-400/15"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-400 text-navy-950">
                <Handshake aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">
                  {t("partnerTitle")}
                </span>
                <span className="block text-xs text-gray-300">
                  {t("partnerBody")}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-gold-300 max-sm:w-full max-sm:ps-[3.25rem]">
                {t("joinAsPartner")}
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </Link>
          )}
        </div>

        <FooterColumn title={t("quickLinks")} links={quickLinks} />
        <FooterColumn title={t("important")} links={important} />
        <FooterColumn title={t("support")} links={support} />
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-[88rem] flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm sm:px-6 lg:px-10">
          <p>{t("copyright", { year: new Date().getFullYear() })}</p>
          <a
            href="#top"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/15 px-4 font-medium text-gray-200 transition-colors hover:border-gold-300/50 hover:text-white"
          >
            <ArrowUp aria-hidden="true" className="size-4" />
            {t("backToTop")}
          </a>
        </div>
      </div>
    </footer>
  );
}
