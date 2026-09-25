import { useTranslations } from "next-intl";

import { MediaImage } from "@/components/media/media-image";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  formatFeeRange,
  formatPackage,
  formatPercent,
} from "@/lib/catalogue/format";
import type { UniversityCard as CardData } from "@/lib/catalogue/universities";
import type { AdmissionStatusFilter } from "@/lib/catalogue/university-filters";

/** Open admissions are the useful signal; a closed one is stated plainly. */
const STATUS_TONE: Record<
  AdmissionStatusFilter,
  "green" | "amber" | "gray" | "blue"
> = {
  open: "green",
  "opening-soon": "blue",
  "closing-soon": "amber",
  closed: "gray",
};

/**
 * One result in the search list (SRCH-03).
 *
 * Every line is left out when the data behind it is missing, so a college the
 * client has only partly filled in still looks deliberate instead of showing
 * "Fee: —". Nothing here is estimated.
 */
export function UniversityCard({ university }: { university: CardData }) {
  const t = useTranslations("Catalogue");
  const fee = formatFeeRange(
    university.feeMin,
    university.feeMax,
    university.feeOpenEnded,
  );
  const eligibility = formatPercent(university.minPercent);
  const placement = formatPercent(university.placementPercent);
  const averagePackage = formatPackage(university.averagePackageLpa);

  const stars = university.placementLevel;

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm">
      {university.cover && (
        <MediaImage
          variants={university.cover.variants}
          alt={university.cover.alt}
          sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
          className="-mx-4 -mt-4 aspect-video w-[calc(100%+2rem)] max-w-none rounded-t-lg bg-gray-100 object-cover"
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          {university.logo && (
            <div className="flex size-12 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white p-1">
              <MediaImage
                variants={university.logo}
                alt={t("logoAlt", { name: university.name })}
                sizes="48px"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-lg font-semibold">
              <Link
                href={`/universities/${university.slug}`}
                className="hover:text-primary-700 hover:underline"
              >
                {university.name}
              </Link>
            </h3>
            <p className="mt-0.5 text-sm text-gray-500">
              {university.location}
            </p>
          </div>
        </div>
        {university.admissionStatus && (
          <Badge tone={STATUS_TONE[university.admissionStatus]} dot>
            {t(`admissionStatus.${university.admissionStatus}`)}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <Badge tone="blue">{t(`universityType.${university.type}`)}</Badge>
        {university.nirfRank !== null && (
          <Badge tone="indigo">
            {t("nirfRank", { rank: university.nirfRank })}
          </Badge>
        )}
        {university.hostel && university.hostel !== "none" && (
          <Badge tone="gray">{t("hostelAvailable")}</Badge>
        )}
      </div>

      {university.popularCourses.length > 0 && (
        <p className="text-sm">
          <span className="text-gray-500">{t("popularCourses")}: </span>
          {university.popularCourses.join(" · ")}
        </p>
      )}

      {university.admissionExams.length > 0 && (
        <p className="text-sm">
          <span className="text-gray-500">{t("admissionVia")}: </span>
          {university.admissionExams.join(", ")}
        </p>
      )}

      {university.suitableFor.length > 0 && (
        <p className="text-sm">
          <span className="text-gray-500">{t("suitableFor")}: </span>
          {university.suitableFor
            .map((tag) =>
              tag.key === "marks"
                ? t("suitable.marks", { percent: tag.percent })
                : t(`suitable.${tag.key}`),
            )
            .join(" · ")}
        </p>
      )}

      {university.jeeChance && (
        <div>
          <Badge tone={university.jeeChance === "likely" ? "green" : "amber"}>
            {t(`jeeChance.${university.jeeChance}`)}
          </Badge>
        </div>
      )}

      {stars !== null && (
        <p className="text-sm">
          <span className="text-gray-500">{t("placementLevel")}: </span>
          <span
            role="img"
            aria-label={t("placementStars", { stars })}
            className="text-amber-500"
          >
            {"★".repeat(stars)}
            <span className="text-gray-300">{"★".repeat(5 - stars)}</span>
          </span>{" "}
          <span className="font-medium text-ink">
            {t(`placementName.${stars as 1 | 2 | 3 | 4 | 5}`)}
          </span>
        </p>
      )}

      {(fee ?? eligibility ?? placement ?? averagePackage) && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          {fee && (
            <div>
              <dt className="text-gray-500">{t("approxFee")}</dt>
              <dd className="font-medium text-ink">{fee}</dd>
            </div>
          )}
          {eligibility && (
            <div>
              <dt className="text-gray-500">{t("approxEligibility")}</dt>
              <dd className="font-medium text-ink">
                {t("eligibilityPercent", { percent: eligibility })}
              </dd>
            </div>
          )}
          {placement && (
            <div>
              <dt className="text-gray-500">{t("placementLabel")}</dt>
              <dd className="font-medium text-ink">{placement}</dd>
            </div>
          )}
          {averagePackage && (
            <div>
              <dt className="text-gray-500">{t("averagePackageLabel")}</dt>
              <dd className="font-medium text-ink">{averagePackage}</dd>
            </div>
          )}
        </dl>
      )}

      {/*
       * The three actions from SRCH-04. The two counselling ones both open the
       * enquiry form on this college's page, because that is what talking to a
       * counsellor about this college actually means — the form arrives with
       * the college already attached to it.
       */}
      <div className="flex flex-wrap gap-2">
        {/* Eligibility is stated per course, on the college's page. */}
        <Link
          href={`/universities/${university.slug}#courses`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("checkEligibility")}
        </Link>
        <Link
          href={`/universities/${university.slug}#enquire`}
          className={buttonVariants({ variant: "cta" })}
        >
          {t("getCounselling")}
        </Link>
      </div>
    </article>
  );
}
