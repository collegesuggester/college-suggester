import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";

import { PageHero } from "@/components/layout/page-hero";
import { EnquirySection } from "@/components/leads/enquiry-section";
import { Badge } from "@/components/ui/badge";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  getAdmissionColleges,
  getUpcomingAdmissionDates,
} from "@/lib/catalogue/admission";
import { getAdmissionYear } from "@/lib/content/site-settings";

const PATH = "/admission";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admission">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const [t, year] = await Promise.all([
    getTranslations({ locale, namespace: "AdmissionPage" }),
    getAdmissionYear(),
  ]);
  return {
    title: t("title", { year }),
    description: t("metaDescription", { year }),
    alternates: {
      canonical: localizedPath(locale, PATH),
      languages: languageAlternates(PATH),
    },
  };
}

const STATUS_TONE = {
  open: "green",
  "closing-soon": "amber",
  "opening-soon": "blue",
} as const;

/**
 * Admission {year}: which colleges are taking applications and the dates to
 * remember, all from the university data the client keeps (docs/02 §5).
 */
export default async function AdmissionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admission">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [t, tc, format, year, colleges, dates] = await Promise.all([
    getTranslations("AdmissionPage"),
    getTranslations("Catalogue"),
    getFormatter(),
    getAdmissionYear(),
    getAdmissionColleges(),
    getUpcomingAdmissionDates(locale),
  ]);

  return (
    <>
      <PageHero title={t("title", { year })} intro={t("intro")} />
      <div className="container-page py-10">
        <section aria-labelledby="open-heading">
          <h2 id="open-heading" className="text-xl font-bold">
            {t("openTitle")}
          </h2>
          {colleges.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
              {t("noColleges")}
            </p>
          ) : (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {colleges.map((college) => (
                <li key={college.slug}>
                  <Link
                    href={`/universities/${college.slug}`}
                    className="flex h-full items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-300 hover:bg-primary-50"
                  >
                    <span className="font-medium text-ink">{college.name}</span>
                    <Badge tone={STATUS_TONE[college.status]} dot>
                      {tc(`admissionStatus.${college.status}`)}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="dates-heading" className="mt-10">
          <h2 id="dates-heading" className="text-xl font-bold">
            {t("datesTitle")}
          </h2>
          {dates.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-gray-300 bg-white p-6 text-center text-gray-600">
              {t("noDates")}
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs tracking-wide text-gray-500 uppercase">
                  <tr>
                    <th scope="col" className="px-3 py-2">
                      {t("date")}
                    </th>
                    <th scope="col" className="px-3 py-2">
                      {t("college")}
                    </th>
                    <th scope="col" className="px-3 py-2">
                      {t("what")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dates.map((item) => (
                    <tr
                      key={`${item.universitySlug}-${item.event}-${item.date}`}
                      className="border-t border-gray-100 align-top"
                    >
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {format.dateTime(new Date(`${item.date}T00:00:00Z`), {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        })}
                        {item.isTentative && (
                          <span className="ms-2 text-xs text-amber-800">
                            {t("tentative")}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Link
                          href={`/universities/${item.universitySlug}`}
                          className="font-medium text-primary-700 hover:underline"
                        >
                          {item.universityName}
                        </Link>
                      </td>
                      <td className="px-3 py-2">
                        {tc(`dateEvent.${item.event}`)}
                        {item.notes && (
                          <span className="block text-gray-600">
                            {item.notes}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-gray-500">{t("dateNote")}</p>
        </section>

        <section
          id="enquire"
          aria-labelledby="enquire-heading"
          className="mt-10 scroll-mt-24 rounded-lg bg-surface-alt p-5 sm:p-8"
        >
          <h2 id="enquire-heading" className="text-xl font-bold">
            {t("helpTitle")}
          </h2>
          <p className="mt-1 mb-4 max-w-xl text-gray-600">{t("helpBody")}</p>
          <div className="max-w-xl">
            <EnquirySection
              locale={locale}
              formType="inquiry"
              sourcePage={localizedPath(locale, PATH)}
              searchParams={await searchParams}
            />
          </div>
        </section>
      </div>
    </>
  );
}
