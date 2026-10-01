import { Mail, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { formatPhone, telHref, whatsAppHref } from "@/lib/contact";
import { getContactDetails } from "@/lib/content/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("supportTitle") };
}

/**
 * Support (DASH-02): the office's contact details from Settings. Only what
 * the client has entered is shown (TRUST-04).
 */
export default async function StudentSupportPage() {
  const [t, contact] = await Promise.all([
    getTranslations("Student"),
    getContactDetails(),
  ]);
  const call = telHref(contact.phone);
  const whatsApp = whatsAppHref(contact.whatsapp);
  const hasAny = Boolean(call ?? whatsApp ?? contact.email);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8">
      <h1 className="text-2xl font-bold">{t("supportTitle")}</h1>
      <p className="mt-1 text-gray-600">{t("supportIntro")}</p>

      {hasAny ? (
        <div className="mt-6 flex flex-wrap gap-3">
          {call && (
            <a href={call} className={buttonVariants({ variant: "outline" })}>
              <Phone aria-hidden="true" className="size-4" />
              {t("callUs")} · {formatPhone(contact.phone)}
            </a>
          )}
          {whatsApp && (
            <a
              href={whatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "whatsapp" })}
            >
              <MessageCircle aria-hidden="true" className="size-4" />
              {t("whatsappUs")}
            </a>
          )}
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Mail aria-hidden="true" className="size-4" />
              {t("emailUs")}
            </a>
          )}
        </div>
      ) : (
        <p className="mt-6 rounded-xl bg-surface-alt px-4 py-3 text-gray-600">
          {t("noContact")}
        </p>
      )}
    </section>
  );
}
