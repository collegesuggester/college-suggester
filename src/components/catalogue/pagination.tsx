import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import {
  filtersHref,
  type UniversityFilters,
} from "@/lib/catalogue/university-filters";

const linkClasses =
  "inline-flex min-h-11 items-center rounded-md border border-gray-300 px-4 text-sm font-medium text-gray-700 transition-colors hover:bg-primary-50 hover:text-primary-700";

/**
 * Previous / next links with the page in the address, so each page of results
 * can be linked to and crawled. Real links, not buttons: they work without
 * JavaScript and can be opened in a new tab.
 */
export function Pagination({
  filters,
  page,
  pageCount,
  basePath,
}: {
  filters: UniversityFilters;
  page: number;
  pageCount: number;
  basePath: string;
}) {
  const t = useTranslations("Universities");
  if (pageCount <= 1) return null;

  return (
    <nav
      aria-label={t("pageOf", { page, pageCount })}
      className="mt-8 flex items-center justify-between gap-3"
    >
      {page > 1 ? (
        <Link
          href={filtersHref(basePath, filters, { page: page - 1 })}
          rel="prev"
          className={linkClasses}
        >
          {t("previous")}
        </Link>
      ) : (
        <span />
      )}

      <p className="text-sm text-gray-600">
        {t("pageOf", { page, pageCount })}
      </p>

      {page < pageCount ? (
        <Link
          href={filtersHref(basePath, filters, { page: page + 1 })}
          rel="next"
          className={linkClasses}
        >
          {t("next")}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
