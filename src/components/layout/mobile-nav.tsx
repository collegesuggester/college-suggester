"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { Route } from "next";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CloseIcon } from "@/components/icons/close-icon";
import { MenuIcon } from "@/components/icons/menu-icon";
import { PhoneIcon } from "@/components/icons/phone-icon";
import { LanguageSwitcher } from "@/components/language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { features } from "@/config/features";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { MenuLink } from "@/lib/content/menu-tree";

type MobileNavProps = {
  links: MenuLink[];
  /** Ready-made tel: / wa.me links, or null when the client hasn't set a number. */
  callUrl: string | null;
  whatsAppUrl: string | null;
  /** The signed-in person's own area, shown instead of Login; null if signed out. */
  dashboardHref?: string | null;
  /** False for partners and staff, who have no use for the partner sign-up. */
  showJoin?: boolean;
  className?: string;
};

/**
 * The ☰ drawer (docs/05 §8.4): menu, language, Call / WhatsApp and, once the
 * Partner module ships, Login and Join as Partner.
 *
 * Radix's dialog handles the accessibility this needs and is easy to get wrong:
 * focus moves into the drawer and is trapped, Esc and the overlay close it,
 * the page behind stops scrolling, and focus returns to the ☰ button.
 */
export function MobileNav({
  links,
  callUrl,
  whatsAppUrl,
  dashboardHref = null,
  showJoin = true,
  className,
}: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("Header");

  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label={t("openMenu")}
        data-testid="open-menu"
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-md text-gray-700 transition-colors hover:bg-primary-50 hover:text-primary-700",
          className,
        )}
      >
        <MenuIcon className="size-6" />
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 inset-e-0 z-50 flex w-[85%] max-w-sm flex-col gap-6 overflow-y-auto bg-white p-4 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-heading text-base font-semibold text-ink">
              {t("mainMenu")}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t("closeMenu")}
              className="inline-flex size-11 items-center justify-center rounded-md text-gray-700 transition-colors hover:bg-gray-100"
            >
              <CloseIcon className="size-5" />
            </Dialog.Close>
          </div>

          {links.length > 0 && (
            <nav aria-label={t("mainMenu")}>
              <ul className="flex flex-col">
                {links.map((link) => (
                  <li key={link.id}>
                    <Link
                      href={link.href}
                      onClick={close}
                      className="flex min-h-11 items-center rounded-md px-3 font-medium text-gray-800 transition-colors hover:bg-primary-50 hover:text-primary-700"
                    >
                      {link.label}
                    </Link>
                    {link.children.length > 0 && (
                      <ul className="ms-3 mb-1 border-s border-gray-200 ps-3">
                        {link.children.map((child) => (
                          <li key={child.id}>
                            <Link
                              href={child.href}
                              onClick={close}
                              className="flex min-h-11 items-center rounded-md px-3 text-[15px] text-gray-600 transition-colors hover:bg-primary-50 hover:text-primary-700"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="flex flex-col gap-2">
            {callUrl && (
              <a
                href={callUrl}
                className={buttonVariants({ variant: "outline", block: true })}
              >
                <PhoneIcon className="size-[18px]" />
                {t("callNow")}
              </a>
            )}
            {whatsAppUrl && (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "whatsapp", block: true })}
              >
                {t("whatsApp")}
              </a>
            )}
            {features.partnerPortal && (
              <>
                {dashboardHref ? (
                  <NextLink
                    href={dashboardHref as Route}
                    onClick={close}
                    className={buttonVariants({
                      variant: "primary",
                      block: true,
                    })}
                  >
                    {t("myDashboard")}
                  </NextLink>
                ) : (
                  <Link
                    href="/login"
                    onClick={close}
                    className={buttonVariants({
                      variant: "primary",
                      block: true,
                    })}
                  >
                    {t("login")}
                  </Link>
                )}
                {showJoin && (
                  <Link
                    href="/join-as-partner"
                    onClick={close}
                    className="flex min-h-11 items-center justify-center rounded-md text-sm font-medium text-primary-700 underline underline-offset-4"
                  >
                    {t("joinAsPartner")}
                  </Link>
                )}
              </>
            )}
          </div>

          <LanguageSwitcher className="mt-auto" />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
