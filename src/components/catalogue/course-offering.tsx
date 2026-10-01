import { getFormatter, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import {
  formatCourseFee,
  formatFee,
  formatPercent,
  formatRupees,
} from "@/lib/catalogue/format";
import type { UniversityCourseRow } from "@/lib/catalogue/universities";

import { Facts, facts } from "./facts";

/**
 * One course at one university, as a card: its fee, then the facts a family
 * compares — duration, minimum marks, exams, seats, last date — then
 * eligibility and fee notes. Shared by the university page and the page for
 * the course at that university, so both always say the same thing.
 */
export async function CourseOffering({
  course,
  href,
  headingLevel = 3,
}: {
  course: UniversityCourseRow;
  /** Links the course name to its own page, when there is one. */
  href?: string;
  headingLevel?: 2 | 3;
}) {
  const [t, format] = await Promise.all([
    getTranslations("UniversityPage"),
    getFormatter(),
  ]);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const title = (
    <>
      {course.name}
      {course.specialisation && ` — ${course.specialisation}`}
    </>
  );

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 transition hover:border-primary-200 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Heading className="text-lg font-semibold text-ink">
          {href ? (
            <Link
              href={href}
              className="hover:text-primary-700 hover:underline"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </Heading>
        <p className="rounded-full bg-primary-50 px-3 py-1 font-bold text-primary-800">
          {formatCourseFee(course)}
        </p>
      </div>

      <div className="mt-3">
        <Facts
          items={facts([
            course.durationYears !== null && {
              label: t("duration"),
              value: t("durationYears", { years: course.durationYears }),
            },
            course.feePerYear !== null && {
              label: t("feePerYear"),
              value: formatFee(course.feePerYear),
            },
            course.minPercentGeneral !== null && {
              label: t("minPercent"),
              value: t("generalPercent", {
                percent: formatPercent(course.minPercentGeneral) ?? "",
              }),
            },
            course.exams.length > 0 && {
              label: t("entranceExams"),
              value: course.exams.join(", "),
            },
            course.seats !== null && {
              label: t("seats"),
              value: String(course.seats),
            },
            course.applicationFee !== null && {
              label: t("applicationFee"),
              value: formatRupees(course.applicationFee),
            },
            course.applicationLastDate && {
              label: t("lastDate"),
              value: format.dateTime(course.applicationLastDate, {
                dateStyle: "medium",
              }),
            },
          ])}
        />
      </div>

      {(course.eligibilityText ?? course.requiredSubjects) && (
        <p className="mt-3 text-sm text-gray-700">
          <span className="text-gray-500">{t("eligibility")}: </span>
          {course.eligibilityText ?? course.requiredSubjects}
        </p>
      )}

      {course.cutoffs.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-medium text-ink">{t("cutoffsTitle")}</p>
          <ul className="mt-1 grid gap-1 text-gray-700">
            {course.cutoffs.map((cutoff) => (
              <li key={`${cutoff.examSlug}-${cutoff.year}-${cutoff.category}`}>
                {t("cutoffLine", {
                  exam: cutoff.examName,
                  year: cutoff.year,
                  category: t(`cutoffCategory.${cutoff.category}`),
                  rank: format.number(cutoff.closingRank),
                })}{" "}
                <a
                  href={cutoff.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-700 underline underline-offset-2"
                >
                  {t("cutoffSource")}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-gray-500">{t("cutoffNote")}</p>
        </div>
      )}

      {course.feeNotes && (
        <p className="mt-2 text-sm text-gray-600">{course.feeNotes}</p>
      )}
    </div>
  );
}
