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
  comparePairSlug,
  isCanonicalPair,
  parseComparePair,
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

async function loadPair(pair: string, locale: string) {
  const parsed = parseComparePair(pair);
  if (!parsed) return null;

  const [a, b] = await Promise.all([
    getUniversityBySlug(parsed.a, locale),
    getUniversityBySlug(parsed.b, locale),
  ]);
  return a && b ? { a, b } : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compare/[pair]">): Promise<Metadata> {
  const { locale, pair } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const loaded = await loadPair(pair, locale);
  if (!loaded) return {};

  const t = await getTranslations({ locale, namespace: "Compare" });
  const path = `/compare/${pair}`;

  return {
    title: t("pairTitle", { a: loaded.a.name, b: loaded.b.name }),
    description: t("metaDescription"),
    alternates: {
      canonical: localizedPath(locale, path),
      languages: languageAlternates(path),
    },
  };
}

function Row({ label, a, b }: { label: string; a: ReactNode; b: ReactNode }) {
  return (
    <tr className="border-t border-gray-200">
      <th
        scope="row"
        className="sticky start-0 bg-white p-3 text-start text-sm font-medium text-gray-600"
      >
        {label}
      </th>
      <td className="p-3 align-top">{a}</td>
      <td className="p-3 align-top">{b}</td>
    </tr>
  );
}

/**
 * Two colleges side by side (CMP-02).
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
    const parsed = parseComparePair(pair);
    const canonical = parsed && comparePairSlug(parsed.a, parsed.b);
    if (canonical) redirect({ href: `/compare/${canonical}`, locale });
    notFound();
  }

  const loaded = await loadPair(pair, locale);
  if (!loaded) {
    notFound();
  }

  const t = await getTranslations("Compare");
  const tc = await getTranslations("Catalogue");
  const { a, b } = loaded;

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
          {t("pairTitle", { a: a.name, b: b.name })}
        </h1>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-start">
            <thead>
              <tr>
                <td className="w-40" />
                {[a, b].map((university) => (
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
                a={orUnknown(a.location)}
                b={orUnknown(b.location)}
              />
              <Row
                label={t("rows.type")}
                a={<Badge tone="blue">{tc(`universityType.${a.type}`)}</Badge>}
                b={<Badge tone="blue">{tc(`universityType.${b.type}`)}</Badge>}
              />
              <Row
                label={t("rows.fees")}
                a={orUnknown(feeRange(a))}
                b={orUnknown(feeRange(b))}
              />
              <Row
                label={t("rows.ranking")}
                a={orUnknown(
                  a.nirfRank === null
                    ? null
                    : tc("nirfRank", { rank: a.nirfRank }),
                )}
                b={orUnknown(
                  b.nirfRank === null
                    ? null
                    : tc("nirfRank", { rank: b.nirfRank }),
                )}
              />
              <Row
                label={t("rows.placement")}
                a={orUnknown(formatPercent(a.placementPercent))}
                b={orUnknown(formatPercent(b.placementPercent))}
              />
              <Row
                label={t("rows.averagePackage")}
                a={orUnknown(formatPackage(a.averagePackageLpa))}
                b={orUnknown(formatPackage(b.averagePackageLpa))}
              />
              <Row
                label={t("rows.courses")}
                a={orUnknown(courseCount(a))}
                b={orUnknown(courseCount(b))}
              />
              <Row
                label={t("rows.hostel")}
                a={orUnknown(a.hostel ? tc(`hostel.${a.hostel}`) : null)}
                b={orUnknown(b.hostel ? tc(`hostel.${b.hostel}`) : null)}
              />
              <Row
                label={t("rows.admission")}
                a={orUnknown(
                  a.admissionStatus
                    ? tc(`admissionStatus.${a.admissionStatus}`)
                    : null,
                )}
                b={orUnknown(
                  b.admissionStatus
                    ? tc(`admissionStatus.${b.admissionStatus}`)
                    : null,
                )}
              />
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {[a, b].map((university) => (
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
