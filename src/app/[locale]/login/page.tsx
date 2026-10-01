import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import NextLink from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { studentLoginAvailable } from "@/lib/students/availability";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/login">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Login" });
  // A doorway, not content: nothing here for a search engine.
  return {
    title: t("title"),
    description: t("metaDescription"),
    robots: { index: false, follow: true },
  };
}

/**
 * The header's Login button lands here (PRT-06): Student or Partner.
 *
 * Partner is live in Phase 1; Student is shown as coming soon until OTP
 * sign-in ships in Phase 2, so the choice the client designed is visible from
 * day one without a card that leads nowhere.
 */
export default async function LoginChooserPage({
  params,
}: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations("Login");

  return (
    <div className="container-page py-12">
      <h1 className="text-center text-2xl font-bold sm:text-3xl">
        {t("chooseHeading")}
      </h1>

      <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
        <section className="flex flex-col rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="font-heading text-lg font-bold text-ink">
            {t("studentTitle")}
          </h2>
          <p className="mt-2 flex-1 text-gray-600">{t("studentBody")}</p>
          {studentLoginAvailable() ? (
            <Link
              href="/login/student"
              className={buttonVariants({ variant: "gold", className: "mt-4" })}
            >
              {t("studentSignIn")}
            </Link>
          ) : (
            <p className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-gray-100 px-4 text-sm font-medium text-gray-500">
              {t("studentComingSoon")}
            </p>
          )}
        </section>

        <section className="flex flex-col rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="font-heading text-lg font-bold text-ink">
            {t("partnerTitle")}
          </h2>
          <p className="mt-2 flex-1 text-gray-600">{t("partnerBody")}</p>
          {/* The Partner Panel is outside language routing: Next's own Link,
              not the language-aware one, so no /hi/ is put in front of it. */}
          <NextLink
            href="/partner/login"
            className={buttonVariants({ className: "mt-4" })}
          >
            {t("partnerSignIn")}
          </NextLink>
          <p className="mt-3 text-center text-sm text-gray-600">
            {t("notAPartner")}{" "}
            <Link
              href="/join-as-partner"
              className="font-medium text-primary-700 underline underline-offset-4"
            >
              {t("applyLink")}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
