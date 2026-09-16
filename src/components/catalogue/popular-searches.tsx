import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { FilterOption } from "@/lib/catalogue/universities";
import { EMPTY_FILTERS, filtersHref } from "@/lib/catalogue/university-filters";

/**
 * "Popular searches" chips (SRCH-05).
 *
 * The chips are courses that actually exist in the catalogue, so a chip can
 * never lead to an empty list. The mockup's fixed list (B.Tech CSE, MBA, BCA,
 * MBBS, B.Pharm) is the order the client's data already uses.
 */
export function PopularSearches({ courses }: { courses: FilterOption[] }) {
  const t = useTranslations("Universities");
  if (courses.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-gray-500">{t("popularSearches")}:</span>
      {courses.map((course) => (
        <Link
          key={course.value}
          href={filtersHref("/universities", EMPTY_FILTERS, {
            course: course.value,
          })}
          className="inline-flex min-h-9 items-center rounded-full bg-primary-50 px-3 text-sm font-medium text-primary-700 transition-colors hover:bg-primary-100"
        >
          {course.label}
        </Link>
      ))}
    </div>
  );
}
