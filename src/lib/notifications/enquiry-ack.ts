import "server-only";

import { getTranslations } from "next-intl/server";

import { siteConfig } from "@/config/site";
import { localizedPath } from "@/i18n/alternates";
import { type Locale, routing } from "@/i18n/routing";
import { studentLoginAvailable } from "@/lib/students/availability";

import { sendEmail } from "./email";
import { enquiryEmail } from "./notice-text";

/**
 * "We have your enquiry" to the student (NOTIF-01), in their language, when
 * they gave an email. Only for a first enquiry: someone who enquires again
 * is already being helped and needs no second copy. Never throws, and
 * written to the server log until the email provider is set up.
 */
export async function sendEnquiryAcknowledgement(input: {
  email: string | null;
  name: string;
  code: string;
  locale: string;
  isNew: boolean;
}): Promise<void> {
  if (!input.email || !input.isNew) return;
  try {
    const locale: Locale =
      routing.locales.find((l) => l === input.locale) ?? routing.defaultLocale;
    const t = await getTranslations({ locale, namespace: "EnquiryEmail" });
    const base = siteConfig.url.replace(/\/$/, "");
    const message = enquiryEmail(
      {
        name: input.name,
        code: input.code,
        universitiesUrl: `${base}${localizedPath(locale, "/universities")}`,
        loginUrl: studentLoginAvailable()
          ? `${base}${localizedPath(locale, "/login/student")}`
          : null,
      },
      {
        subject: (v) => t("subject", v),
        greeting: (v) => t("greeting", v),
        received: (v) => t("received", v),
        callBack: t("callBack"),
        meanwhile: (v) => t("meanwhile", v),
        track: (v) => t("track", v),
        signOff: t("signOff"),
      },
    );
    await sendEmail({ to: input.email, ...message });
  } catch (error) {
    console.error("The enquiry acknowledgement could not be sent.", error);
  }
}
