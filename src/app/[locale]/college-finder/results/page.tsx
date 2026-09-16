import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { findMatchingColleges } from "@/lib/catalogue/finder";
import { formatFee, formatPercent } from "@/lib/catalogue/format";
import { getFinderCriteriaByLeadCode } from "@/lib/leads/lead-criteria";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/college-finder/results">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Finder" });
  // One student's personal list: never indexed.
  return { title: t("resultsTitle"), robots: { index: false, follow: false } };
}

/**
 * The student's college list (docs/03 page 13).
 *
 * Reached with the reference the student was just given, and the answers are
 * read back from their own lead — so the list survives a refresh, can be
 * reopened from the link, and someone who hasn't filled the form in is sent to
 * fill it in.
 */
export default async function FinderResultsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/college-finder/results">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [t, tc] = await Promise.all([
    getTranslations("Finder"),
    getTranslations("Catalogue"),
  ]);
  const { ref } = await searchParams;
  const criteria =
    typeof ref === "string" ? await getFinderCriteriaByLeadCode(ref) : null;

  if (!criteria) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="text-2xl font-bold sm:text-3xl">{t("resultsTitle")}</h1>
        <p className="mx-auto mt-4 max-w-md text-gray-600">{t("needsForm")}</p>
        <Link
          href="/college-finder"
          className={buttonVariants({ className: "mt-6" })}
        >
          {t("startOver")}
        </Link>
      </div>
    );
  }

  const matches = await findMatchingColleges(criteria, locale);

  return (
    <div className="container-page py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">{t("resultsTitle")}</h1>
      <p className="mt-2 text-gray-700">
        {t("resultsSummary", { count: matches.length })}
      </p>
      <p className="mt-2 max-w-2xl text-sm text-gray-500">{t("indicative")}</p>

      {matches.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-gray-300 bg-surface-alt p-8 text-center">
          <p className="font-semibold text-ink">{t("noMatches")}</p>
          <p className="mt-1 text-gray-600">{t("noMatchesHint")}</p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4">
          {matches.map((match) => (
            <li
              key={match.slug}
              className="rounded-lg border border-gray-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">
                    <Link
                      href={`/universities/${match.slug}`}
                      className="hover:text-primary-700 hover:underline"
                    >
                      {match.name}
                    </Link>
                  </h2>
                  <p className="mt-0.5 text-sm text-gray-500">
                    {match.location}
                  </p>
                </div>
                <Badge tone={match.label === "good" ? "green" : "amber"} dot>
                  {match.label === "good" ? t("goodMatch") : t("moderateMatch")}
                </Badge>
              </div>

              <div className="mt-3">
                <h3 className="text-sm text-gray-500">
                  {t("matchingCourses")}
                </h3>
                <ul className="mt-1 grid gap-1 text-sm">
                  {match.courses.map((course) => (
                    <li key={course.name} className="flex flex-wrap gap-x-2">
                      <span className="font-medium text-ink">
                        {course.name}
                      </span>
                      <span className="text-gray-600">
                        {formatFee(course.totalFee)}
                      </span>
                      {course.minPercent !== null && (
                        <span className="text-gray-500">
                          {t("minPercentNeeded", {
                            percent: formatPercent(course.minPercent) ?? "",
                          })}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={`/universities/${match.slug}`}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "mt-4",
                })}
              >
                {tc("viewDetails")}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/college-finder"
        className={buttonVariants({ variant: "ghost", className: "mt-6" })}
      >
        {t("startOver")}
      </Link>
    </div>
  );
}
