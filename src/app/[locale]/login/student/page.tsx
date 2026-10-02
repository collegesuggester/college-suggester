import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { StudentLoginForm } from "@/components/students/student-login-form";
import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getSignedInUser } from "@/lib/auth/session";
import { getNonce } from "@/lib/security/nonce";
import { studentLoginAvailable } from "@/lib/students/availability";
import { safeStudentNext } from "@/lib/students/next-path";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/login/student">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Student" });
  // A sign-in page has nothing for search engines.
  return { title: t("loginTitle"), robots: { index: false, follow: false } };
}

/** Student sign-in by mobile number and SMS code (DASH-01, PRT-06). */
export default async function StudentLoginPage({
  params,
  searchParams,
}: PageProps<"/[locale]/login/student">) {
  const { locale } = await params;
  // Where to continue afterwards, e.g. the checkout of the plan they chose.
  const next = safeStudentNext((await searchParams).next);
  if (!hasLocale(routing.locales, locale) || !studentLoginAvailable()) {
    notFound();
  }
  setRequestLocale(locale);

  // Already signed in as a student: straight to the dashboard.
  const user = await getSignedInUser();
  if (user?.role === "student") {
    redirect(localizedPath(locale, next ?? "/student") as Route);
  }

  const t = await getTranslations("Student");

  return (
    <section className="relative isolate overflow-hidden bg-hero">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
      <div className="container-page flex justify-center py-12 sm:py-16">
        <div className="w-full max-w-md rounded-2xl border-t-4 border-t-gold-400 bg-white p-6 shadow-xl sm:p-8">
          <h1 className="text-2xl font-bold">{t("loginTitle")}</h1>
          <p className="mt-2 text-gray-600">
            {next?.startsWith("/checkout/")
              ? t("loginIntroCheckout")
              : t("loginIntro")}
          </p>
          <div className="mt-6">
            <StudentLoginForm
              locale={locale}
              turnstileSiteKey={
                process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null
              }
              nonce={await getNonce()}
              next={next}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
