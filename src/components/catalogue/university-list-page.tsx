import { getTranslations } from "next-intl/server";

import {
  getFilterOptions,
  searchUniversities,
} from "@/lib/catalogue/universities";
import { getJeeMainCandidates } from "@/lib/content/site-settings";
import { getNonce } from "@/lib/security/nonce";
import {
  hasActiveFilters,
  type UniversityFilters,
} from "@/lib/catalogue/university-filters";

import { PageHero } from "@/components/layout/page-hero";

import { AdmissionNotice } from "./admission-notice";
import { FilterPanel } from "./filter-panel";
import { Pagination } from "./pagination";
import { PopularSearches } from "./popular-searches";
import { UniversityCard } from "./university-card";

/**
 * The search results page, shared by `/universities` and the state and city
 * listings (SRCH-01…06). Those three differ only in their heading and which
 * filter is already applied, so they share this one implementation.
 */
export async function UniversityListPage({
  locale,
  filters,
  basePath,
  heading,
  intro,
}: {
  locale: string;
  filters: UniversityFilters;
  basePath: string;
  heading: string;
  intro?: string;
}) {
  const [t, results, options, candidates] = await Promise.all([
    getTranslations("Universities"),
    searchUniversities(filters, locale),
    getFilterOptions(locale, filters.state),
    getJeeMainCandidates(),
  ]);

  // Nothing is live yet, as opposed to "your filters matched nothing".
  const catalogueIsEmpty = options.states.length === 0;

  return (
    <>
      <PageHero title={heading} intro={intro} />
      <div className="container-page py-8">
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="lg:sticky lg:top-20 lg:self-start">
            <FilterPanel
              filters={filters}
              options={options}
              showJeePercentile={candidates !== null}
              nonce={await getNonce()}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* The results' heading, so the cards' h3 titles sit under an h2
                and screen readers can jump straight to the list. */}
              <h2 className="font-sans text-sm font-medium text-gray-700">
                {t("resultCount", { count: results.total })}
              </h2>
            </div>

            <div className="mt-3">
              <PopularSearches courses={options.courses.slice(0, 5)} />
            </div>

            <AdmissionNotice className="mt-2 text-xs text-gray-500" />

            {results.items.length > 0 ? (
              <ul className="mt-4 grid gap-4">
                {results.items.map((university) => (
                  <li key={university.slug}>
                    <UniversityCard university={university} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4 rounded-lg border border-dashed border-gray-300 bg-surface-alt p-8 text-center">
                {catalogueIsEmpty ? (
                  <p className="text-gray-600">{t("emptyCatalogue")}</p>
                ) : (
                  <>
                    <p className="font-semibold text-ink">{t("emptyTitle")}</p>
                    {hasActiveFilters(filters) && (
                      <p className="mt-1 text-gray-600">{t("emptyHint")}</p>
                    )}
                  </>
                )}
              </div>
            )}

            <Pagination
              filters={filters}
              page={results.page}
              pageCount={results.pageCount}
              basePath={basePath}
            />
          </div>
        </div>
      </div>
    </>
  );
}
