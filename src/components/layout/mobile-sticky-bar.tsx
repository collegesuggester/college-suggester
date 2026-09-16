import { getTranslations } from "next-intl/server";

import { PhoneIcon } from "@/components/icons/phone-icon";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { telHref, whatsAppHref } from "@/lib/contact";
import { getContactDetails } from "@/lib/content/site-settings";

const buttonClasses =
  "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs font-semibold transition-colors";

/**
 * Bottom bar on mobile (GLB-02, docs/05 §8.4): contact is always one tap away.
 *
 * Renders nothing until the client has provided a number, so visitors never see
 * a button that can't do anything. The third button, Enquire, is added with the
 * inquiry form.
 */
export async function MobileStickyBar() {
  const [t, contact] = await Promise.all([
    getTranslations("StickyBar"),
    getContactDetails(),
  ]);

  const callUrl = telHref(contact.phone);
  const whatsAppUrl = whatsAppHref(contact.whatsapp);
  if (!callUrl && !whatsAppUrl) return null;

  return (
    <>
      {/* Keeps the last part of the page reachable above the fixed bar. */}
      <div aria-hidden="true" className="h-14 lg:hidden" />

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-lg lg:hidden">
        <div className="flex min-h-14 items-stretch">
          {callUrl && (
            <a href={callUrl} className={`${buttonClasses} text-primary-700`}>
              <PhoneIcon className="size-5" />
              {t("call")}
            </a>
          )}
          {whatsAppUrl && (
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${buttonClasses} border-s border-gray-200 text-green-700`}
            >
              <WhatsAppIcon className="size-5" />
              {t("whatsApp")}
            </a>
          )}
        </div>
      </div>
    </>
  );
}
