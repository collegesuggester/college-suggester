import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { EnquirySection } from "@/components/leads/enquiry-section";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { languageAlternates, localizedPath } from "@/i18n/alternates";
import { Link, redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  compareSlug,
  isCanonicalPair,
  parseCompare,
} from "@/lib/catalogue/compare";
import {
  formatFeeRange,
  formatPackage,
  formatPercent,
} from "@/lib/catalogue/format";
import {
  getUniversityBySlug,
  type UniversityDetail,
} from "@/lib/catalogue/universities";

/** The two or three colleges in the address, or null if any is unknown. */
async function loadColleges(
  pair: string,
  locale: string,
): Promise<UniversityDetail[] | null> {
  const slugs = parseCompare(pair);
  if (!slugs) return null;
  const found = await Promise.all(
    slugs.map((slug) => getUniversityBySlug(slug, locale)),
  );
  return found.every((college) => college !== null)
    ? (found as UniversityDetail[])
    : null;
}

type CompareWords = (
  key: "pairTitle" | "trioTitle",
  values: Record<string, string>,
) => string;

/** "A vs B", or "A vs B vs C". */
function titleFor(t: CompareWords, colleges: UniversityDetail[]): string {
  const [a, b, c] = colleges.map((college) => college.name);
  return c
    ? t("trioTitle", { a: a!, b: b!, c })
    : t("pairTitle", { a: a!, b: b! });
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compare/[pair]">): Promise<Metadata> {
  const { locale, pair } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const colleges = await loadColleges(pair, locale);
  if (!colleges) return {};

  const t = await getTranslations({ locale, namespace: "Compare" });
  const path = `/compare/${pair}`;

  return {
    title: titleFor(t, colleges),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

function Row({ label, cells }: { label: string; cells: ReactNode[] }) {
  return (
    <tr className="border-t border-gray-200">
      <th
        scope="row"
        className="sticky start-0 z-10 w-28 bg-white p-3 text-start text-sm font-medium text-gray-600 sm:w-40"
      >
        {label}
      </th>
      {cells.map((cell, index) => (
        <td key={index} className="p-3 align-top">
          {cell}
        </td>
      ))}
    </tr>
  );
}

/**
 * Two or three colleges side by side (CMP-02).
 *
 * Neutral on purpose: no highlighting, no "winner" — the comparison shows what
 * is on file and leaves the judgement to the student and their counsellor. A
 * fact the client hasn't entered says so plainly rather than being guessed at.
 */
export default async function ComparePairPage({
  params,
  searchParams,
}: PageProps<"/[locale]/compare/[pair]">) {
  const { locale, pair } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  // "b-vs-a" is the same comparison as "a-vs-b": send it to the one address.
  if (!isCanonicalPair(pair)) {
    const slugs = parseCompare(pair);
    const canonical = slugs && compareSlug(slugs);
    if (canonical) redirect({ href: `/compare/${canonical}`, locale });
    notFound();
  }

  const colleges = await loadColleges(pair, locale);
  if (!colleges) {
    notFound();
  }

  const t = await getTranslations("Compare");
  const tc = await getTranslations("Catalogue");
  /** One row: the same fact for each college. */
  const each = (fact: (university: UniversityDetail) => ReactNode) =>
    colleges.map(fact);

  const unknown = (
    <span className="text-sm text-gray-500">{t("notListed")}</span>
  );
  const orUnknown = (value: string | null | undefined) =>
    value ? <span>{value}</span> : unknown;

  const feeRange = (university: UniversityDetail) => {
    const fees = university.courses.map((course) => course.totalFee);
    return fees.length > 0
      ? formatFeeRange(Math.min(...fees), Math.max(...fees))
      : null;
  };

  const courseCount = (university: UniversityDetail) =>
    university.courses.length > 0 ? String(university.courses.length) : null;

  return (
    <>
      <div className="container-page py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">
          {titleFor(t, colleges)}
        </h1>

        {/* Phones: the table scrolls sideways; say so. */}
        <p className="mt-4 text-sm text-gray-500 sm:hidden">
          {t("swipeHint")} →
        </p>
        <div className="mt-3 overflow-x-auto overscroll-x-contain sm:mt-6">
          <table
            className={`w-full border-collapse text-start ${colleges.length === 3 ? "min-w-[40rem] sm:min-w-[820px]" : "min-w-[29rem] sm:min-w-[640px]"}`}
          >
            <thead>
              <tr>
                <td className="sticky start-0 z-10 w-28 bg-white sm:w-40" />
                {colleges.map((university) => (
                  <th
                    key={university.slug}
                    scope="col"
                    className="p-3 text-start"
                  >
                    <Link
                      href={`/universities/${university.slug}`}
                      className="font-semibold text-primary-700 hover:underline"
                    >
                      {university.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Row
                label={t("rows.location")}
                cells={each((u) => orUnknown(u.location))}
              />
              <Row
                label={t("rows.type")}
                cells={each((u) => (
                  <Badge tone="blue">{tc(`universityType.${u.type}`)}</Badge>
                ))}
              />
              <Row
                label={t("rows.fees")}
                cells={each((u) => orUnknown(feeRange(u)))}
              />
              <Row
                label={t("rows.ranking")}
                cells={each((u) =>
                  orUnknown(
                    u.nirfRank === null
                      ? null
                      : tc("nirfRank", { rank: u.nirfRank }),
                  ),
                )}
              />
              <Row
                label={t("rows.placement")}
                cells={each((u) =>
                  orUnknown(formatPercent(u.placementPercent)),
                )}
              />
              <Row
                label={t("rows.averagePackage")}
                cells={each((u) =>
                  orUnknown(formatPackage(u.averagePackageLpa)),
                )}
              />
              <Row
                label={t("rows.courses")}
                cells={each((u) => orUnknown(courseCount(u)))}
              />
              <Row
                label={t("rows.hostel")}
                cells={each((u) =>
                  orUnknown(u.hostel ? tc(`hostel.${u.hostel}`) : null),
                )}
              />
              <Row
                label={t("rows.admission")}
                cells={each((u) =>
                  orUnknown(
                    u.admissionStatus
                      ? tc(`admissionStatus.${u.admissionStatus}`)
                      : null,
                  ),
                )}
              />
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {colleges.map((university) => (
            <Link
              key={university.slug}
              href={`/universities/${university.slug}`}
              className={buttonVariants({ variant: "outline" })}
            >
              {t("viewCollege", { name: university.name })}
            </Link>
          ))}
        </div>
      </div>

      {/* "Still Confused?" (CMP-03) */}
      <section
        id="enquire"
        className="scroll-mt-24 border-t border-gray-200 bg-surface-alt"
      >
        <div className="container-page grid gap-6 py-10 lg:grid-cols-[1fr_480px] lg:items-center">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">
              {t("stillConfused")}
            </h2>
            <p className="mt-2 max-w-md text-gray-600">
              {t("stillConfusedBody")}
            </p>
          </div>
          <EnquirySection
            locale={locale}
            formType="inquiry"
            sourcePage={`/compare/${pair}`}
            searchParams={await searchParams}
          />
        </div>
      </section>
    </>
  );
}
