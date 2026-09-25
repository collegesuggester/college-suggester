import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { LeadSubmitEvent } from "@/components/tracking/tracking-events";
import { buttonVariants } from "@/components/ui/button";
import { getTracking } from "@/lib/content/site-settings";
import { adsSendTo } from "@/lib/tracking/events";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/**
 * Shown after any lead form (docs/03 page 26).
 *
 * Deliberately not indexed: it is the end of a private conversation, it says
 * nothing useful to a searcher, and it must not turn up in results.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/thank-you">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "ThankYou" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ThankYouPage({
  params,
  searchParams,
}: PageProps<"/[locale]/thank-you">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations("ThankYou");
  const { ref } = await searchParams;
  const tracking = await getTracking();
  // Only our own reference shape is echoed back, never arbitrary text.
  const reference =
    typeof ref === "string" && /^LD-\d{6,}$/.test(ref) ? ref : null;

  return (
    <div className="container-page py-16 text-center">
      <LeadSubmitEvent
        reference={reference}
        adsSendTo={adsSendTo(tracking.adsId, tracking.adsLabel)}
      />
      <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
      <p className="mx-auto mt-4 max-w-xl text-gray-700">{t("body")}</p>

      {reference && (
        <p className="mt-4 text-sm text-gray-500">
          {t("reference", { code: reference })}
        </p>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/universities" className={buttonVariants()}>
          {t("browse")}
        </Link>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
