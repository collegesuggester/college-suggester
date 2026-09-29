import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageHero } from "@/components/layout/page-hero";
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
    <>
      <PageHero title={t("title")} intro={t("intro")} />
      <div className="container-page py-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_560px] lg:items-start">
          <div className="rounded-2xl border border-gray-200 bg-surface-alt p-6 lg:sticky lg:top-24">
            <h2 className="font-heading text-lg font-semibold text-ink">
              {t("whyTitle")}
            </h2>
            <ul className="mt-4 grid max-w-md gap-3">
              {(["why1", "why2", "why3", "why4"] as const).map((key) => (
                <li key={key} className="flex gap-2 text-gray-700">
                  <CircleCheck
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-green-700"
                  />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>

          <PartnerApplicationForm
            locale={locale}
            consentText={consentText}
            states={states}
            turnstileSiteKey={
              process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null
            }
            nonce={await getNonce()}
          />
        </div>
      </div>
    </>
  );
}
