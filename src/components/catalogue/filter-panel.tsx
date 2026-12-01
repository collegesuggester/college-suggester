import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { FilterOptions } from "@/lib/catalogue/universities";

import { CollapseOnSmallScreens } from "./collapse-on-small-screens";
import { SMALL_SCREENS } from "./small-screens";

const FILTERS_ID = "university-filters";
import { SEARCH_BUDGETS } from "@/lib/catalogue/fee-bands";
import { REGIONS } from "@/lib/catalogue/regions";
import {
  ADMISSION_STATUSES,
  activeFilterCount,
  JEE_BANDS,
  MARKS_BANDS,
  HOSTEL_CHOICES,
  PLACEMENT_BANDS,
  RANK_BANDS,
  ROUTES,
  SORT_OPTIONS,
  UNIVERSITY_TYPES,
  type UniversityFilters,
} from "@/lib/catalogue/university-filters";

const fieldClasses =
  "min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

const labelClasses = "block text-sm font-medium text-gray-700";

function Field({
  label,
  name,
  value,
  anyLabel,
  options,
}: {
  label: string;
  name: string;
  value: string | null;
  anyLabel: string;
  options: { value: string; label: string }[];
}) {
  if (options.length === 0) return null;

  return (
    <div>
      <label className={labelClasses} htmlFor={`filter-${name}`}>
        {label}
      </label>
      <select
        id={`filter-${name}`}
        name={name}
        defaultValue={value ?? ""}
        className={`${fieldClasses} mt-1`}
      >
        <option value="">{anyLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Search box, the nine filters (SRCH-02) and sorting.
 *
 * A plain GET form: it works before JavaScript loads, every choice ends up in
 * the address bar (SRCH-06), and the back button behaves the way people expect.
 * On phones it collapses into a native disclosure so the results stay in view.
 */
export function FilterPanel({
  filters,
  options,
  basePath = "/universities",
  showJeePercentile = false,
  nonce,
}: {
  filters: UniversityFilters;
  options: FilterOptions;
  basePath?: string;
  /** Only when the official candidate count is set: a percentile can't be turned into a rank without it. */
  showJeePercentile?: boolean;
  /** The page's CSP nonce, for the script that folds the filters on phones. */
  nonce?: string;
}) {
  const t = useTranslations("Universities");
  const tc = useTranslations("Catalogue");
  const count = activeFilterCount(filters);

  const band = <T extends string>(
    values: readonly T[],
    translate: (value: T) => string,
  ) => values.map((value) => ({ value, label: translate(value) }));

  return (
    <form
      action={basePath}
      method="get"
      className="rounded-lg border border-gray-200 bg-surface-alt p-4"
    >
      <div>
        <label className={labelClasses} htmlFor="filter-q">
          {t("searchLabel")}
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="filter-q"
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder={t("searchPlaceholder")}
            className={fieldClasses}
          />
          <button
            type="submit"
            className={buttonVariants({ className: "shrink-0" })}
          >
            {t("searchLabel")}
          </button>
        </div>
      </div>

      {/*
       * Sent open (desktop shows the filters beside the results, and without
       * JavaScript they still work everywhere). On phones and tablets the
       * script right after closes it before the first paint, so the colleges
       * come first and "Filters" opens them: eleven dropdowns used to push
       * the first result about two screens down.
       */}
      <details
        id={FILTERS_ID}
        className="group mt-4"
        open
        suppressHydrationWarning
      >
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg border border-primary-200 bg-white px-4 text-sm font-semibold text-primary-700 shadow-xs lg:hidden [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          {count > 0 ? t("filtersWithCount", { count }) : t("filters")}
          <ChevronDown
            aria-hidden="true"
            className="ms-auto size-4 transition-transform group-open:rotate-180"
          />
        </summary>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <Field
            label={t("state")}
            name="state"
            value={filters.state}
            anyLabel={t("any")}
            options={options.states}
          />
          <Field
            label={t("city")}
            name="city"
            value={filters.city}
            anyLabel={t("any")}
            options={options.cities}
          />
          <Field
            label={t("course")}
            name="course"
            value={filters.course}
            anyLabel={t("any")}
            options={options.courses}
          />
          <Field
            label={t("type")}
            name="type"
            value={filters.type}
            anyLabel={t("any")}
            options={band(UNIVERSITY_TYPES, (value) =>
              tc(`universityType.${value}`),
            )}
          />
          <Field
            label={t("fee")}
            name="fee"
            value={filters.fee}
            anyLabel={t("any")}
            options={band(SEARCH_BUDGETS, (value) => t(`feeBand.${value}`))}
          />
          <Field
            label={t("marksBandLabel")}
            name="marksBand"
            value={filters.marksBand}
            anyLabel={t("any")}
            options={band(MARKS_BANDS, (value) => t(`marksBand.${value}`))}
          />
          <Field
            label={t("jeeBandLabel")}
            name="jee"
            value={filters.jee}
            anyLabel={t("any")}
            options={band(JEE_BANDS, (value) => t(`jeeBand.${value}`))}
          />
          <Field
            label={t("region")}
            name="region"
            value={filters.region}
            anyLabel={t("any")}
            options={band(REGIONS, (value) => t(`regionOption.${value}`))}
          />
          <Field
            label={t("route")}
            name="route"
            value={filters.route}
            anyLabel={t("any")}
            options={band(ROUTES, (value) => t(`routeOption.${value}`))}
          />
          <div>
            <label className={labelClasses} htmlFor="filter-marks">
              {t("marks")}
            </label>
            <input
              id="filter-marks"
              type="text"
              inputMode="decimal"
              name="marks"
              defaultValue={filters.marks ?? ""}
              placeholder={t("marksPlaceholder")}
              className={`${fieldClasses} mt-1`}
            />
          </div>
          <div>
            <label className={labelClasses} htmlFor="filter-jeeRank">
              {t("jeeRank")}
            </label>
            <input
              id="filter-jeeRank"
              type="text"
              inputMode="numeric"
              name="jeeRank"
              defaultValue={filters.jeeRank ?? ""}
              placeholder={t("jeeRankPlaceholder")}
              className={`${fieldClasses} mt-1`}
            />
          </div>
          {showJeePercentile && (
            <div>
              <label className={labelClasses} htmlFor="filter-jeePercentile">
                {t("jeePercentile")}
              </label>
              <input
                id="filter-jeePercentile"
                type="text"
                inputMode="decimal"
                name="jeePercentile"
                defaultValue={filters.jeePercentile ?? ""}
                placeholder={t("jeePercentilePlaceholder")}
                className={`${fieldClasses} mt-1`}
              />
            </div>
          )}
          <p className="text-xs text-gray-500 sm:col-span-2 lg:col-span-1">
            {t("jeeHint")}
          </p>
          <Field
            label={t("ranking")}
            name="rank"
            value={filters.rank}
            anyLabel={t("any")}
            options={band(RANK_BANDS, (value) => t(`rankBand.${value}`))}
          />
          <Field
            label={t("placement")}
            name="placement"
            value={filters.placement}
            anyLabel={t("any")}
            options={band(PLACEMENT_BANDS, (value) =>
              t(`placementBand.${value}`),
            )}
          />
          <Field
            label={t("hostelFilter")}
            name="hostel"
            value={filters.hostel}
            anyLabel={t("any")}
            options={band(HOSTEL_CHOICES, (value) =>
              t(`hostelChoice.${value}`),
            )}
          />
          <Field
            label={t("status")}
            name="status"
            value={filters.status}
            anyLabel={t("any")}
            options={band(ADMISSION_STATUSES, (value) =>
              tc(`admissionStatus.${value}`),
            )}
          />
          <Field
            label={t("sort")}
            name="sort"
            value={filters.sort}
            anyLabel={t("sortOptions.recommended")}
            options={band(
              SORT_OPTIONS.filter((option) => option !== "recommended"),
              (value) => t(`sortOptions.${value}`),
            )}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className={buttonVariants()}>
            {t("apply")}
          </button>
          {count > 0 && (
            <Link
              href={basePath}
              className="min-h-11 content-center text-sm font-medium text-primary-700 underline underline-offset-4"
            >
              {t("clearAll")}
            </Link>
          )}
        </div>
      </details>
      <script
        nonce={nonce}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `(function(){var d=document.getElementById(${JSON.stringify(FILTERS_ID)});if(d&&window.matchMedia(${JSON.stringify(SMALL_SCREENS)}).matches)d.open=false})()`,
        }}
      />
      <CollapseOnSmallScreens id={FILTERS_ID} />
    </form>
  );
}
