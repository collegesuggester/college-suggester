import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PartnerApplicationForm } from "@/components/partners/application-form";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getStateOptions } from "@/lib/catalogue/states";
import { getNonce } from "@/lib/security/nonce";
import { getConsentText } from "@/lib/leads/consent";

const PATH = "/join-as-partner";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/join-as-partner">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "JoinAsPartner" });
  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
  };
}

/**
 * "Join as Partner" (PRT-01…03).
 *
 * Kept deliberately secondary to the student journey: students are the
 * audience, and this page is reached from the header link and the footer
 * rather than competing with the enquiry form (docs/02 §3A item 5).
 */
export default async function JoinAsPartnerPage({
  params,
}: PageProps<"/[locale]/join-as-partner">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [t, consentText, states] = await Promise.all([
    getTranslations("JoinAsPartner"),
    getConsentText("partner_application", locale),
    getStateOptions(locale),
  ]);

  // Without the wording there is no consent to record, so no form.
  if (!consentText) {
    console.error(
      "No partner-application consent text — the form was not rendered.",
    );
    notFound();
  }

  return (
    <div className="container-page py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_560px] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
          <p className="mt-3 max-w-md text-lg text-gray-600">{t("intro")}</p>

          <h2 className="mt-8 font-heading text-base font-semibold text-ink">
            {t("whyTitle")}
          </h2>
          <ul className="mt-3 grid max-w-md gap-2">
            {(["why1", "why2", "why3", "why4"] as const).map((key) => (
              <li key={key} className="flex gap-2 text-gray-700">
                <span aria-hidden="true" className="text-primary-700">
                  •
                </span>
                {t(key)}
              </li>
            ))}
          </ul>
        </div>

        <PartnerApplicationForm
          locale={locale}
          consentText={consentText}
          states={states}
          turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null}
          nonce={await getNonce()}
        />
      </div>
    </div>
  );
}
