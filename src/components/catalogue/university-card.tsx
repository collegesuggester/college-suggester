import { BookOpen, ClipboardCheck, MapPin, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { MediaImage } from "@/components/media/media-image";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  formatFeeRange,
  formatPackage,
  formatPercent,
  universityInitials,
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
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift">
      {university.cover && (
        <MediaImage
          variants={university.cover.variants}
          alt={university.cover.alt}
          sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
          className="-mx-5 -mt-5 aspect-video w-[calc(100%+2.5rem)] max-w-none rounded-t-2xl bg-gray-100 object-cover"
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          {university.logo ? (
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white p-1">
              <MediaImage
                variants={university.logo}
                alt={t("logoAlt", { name: university.name })}
                sizes="48px"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ) : (
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary-600 to-violet-600 font-heading text-base font-bold text-white shadow-sm"
            >
              {universityInitials(university.name)}
            </span>
          )}
          <div className="min-w-0">
            <h3 className="text-lg leading-snug font-semibold">
              <Link
                href={`/universities/${university.slug}`}
                className="hover:text-primary-700 hover:underline"
              >
                {university.name}
              </Link>
            </h3>
            <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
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
        <p className="flex gap-2 text-sm">
          <BookOpen
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary-600"
          />
          <span>
            <span className="text-gray-500">{t("popularCourses")}: </span>
            {university.popularCourses.join(" · ")}
          </span>
        </p>
      )}

      {university.admissionExams.length > 0 && (
        <p className="flex gap-2 text-sm">
          <ClipboardCheck
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary-600"
          />
          <span>
            <span className="text-gray-500">{t("admissionVia")}: </span>
            {university.admissionExams.join(", ")}
          </span>
        </p>
      )}

      {university.suitableFor.length > 0 && (
        <p className="flex gap-2 text-sm">
          <UserCheck
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary-600"
          />
          <span>
            <span className="text-gray-500">{t("suitableFor")}: </span>
            {university.suitableFor
              .map((tag) =>
                tag.key === "marks"
                  ? t("suitable.marks", { percent: tag.percent })
                  : t(`suitable.${tag.key}`),
              )
              .join(" · ")}
          </span>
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
        <dl className="flex flex-wrap gap-2 text-sm">
          {fee && (
            <div className="min-w-32 flex-1 rounded-xl bg-surface-alt px-3 py-2">
              <dt className="text-gray-500">{t("approxFee")}</dt>
              <dd className="font-medium text-ink">{fee}</dd>
            </div>
          )}
          {eligibility && (
            <div className="min-w-32 flex-1 rounded-xl bg-surface-alt px-3 py-2">
              <dt className="text-gray-500">{t("approxEligibility")}</dt>
              <dd className="font-medium text-ink">
                {t("eligibilityPercent", { percent: eligibility })}
              </dd>
            </div>
          )}
          {placement && (
            <div className="min-w-32 flex-1 rounded-xl bg-surface-alt px-3 py-2">
              <dt className="text-gray-500">{t("placementLabel")}</dt>
              <dd className="font-medium text-ink">{placement}</dd>
            </div>
          )}
          {averagePackage && (
            <div className="min-w-32 flex-1 rounded-xl bg-surface-alt px-3 py-2">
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
      <div className="mt-auto flex flex-wrap gap-2">
        {/* Eligibility is stated per course, on the college's page. */}
        <Link
          href={`/universities/${university.slug}#courses`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("checkEligibility")}
        </Link>
        <Link
          href={`/universities/${university.slug}#enquire`}
          className={buttonVariants({ variant: "cta", className: "shadow-sm" })}
        >
          {t("getCounselling")}
        </Link>
      </div>
    </article>
  );
}
