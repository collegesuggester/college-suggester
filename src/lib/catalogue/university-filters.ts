/**
 * The search URL contract (SRCH-02, SRCH-06).
 *
 * Every filter lives in the address bar, so a result list can be shared,
 * bookmarked, linked from an ad and crawled by Google. That makes these values
 * public input: anything unknown is ignored rather than rejected, so a
 * hand-edited or stale URL still returns a page instead of an error.
 *
 * Pure — no database, no request objects — so the rules are unit-tested.
 */

import { FEE_BANDS, type FeeBand } from "./fee-bands";

// The fee filter and the lead form's budget question share one set of bands.
export { FEE_BANDS, type FeeBand };

export const RANK_BANDS = ["top-100", "top-200", "ranked"] as const;
export const PLACEMENT_BANDS = ["70", "80", "90"] as const;
export const HOSTEL_CHOICES = ["yes", "no"] as const;
export const ADMISSION_STATUSES = [
  "open",
  "opening-soon",
  "closing-soon",
  "closed",
] as const;
export const UNIVERSITY_TYPES = [
  "private",
  "deemed",
  "state-public",
  "central",
  "ini",
  "autonomous-college",
  "affiliated-college",
  "standalone",
] as const;
export const SORT_OPTIONS = [
  "recommended",
  "fee-low",
  "fee-high",
  "rank",
] as const;

export type RankBand = (typeof RANK_BANDS)[number];
export type PlacementBand = (typeof PLACEMENT_BANDS)[number];
export type HostelChoice = (typeof HOSTEL_CHOICES)[number];
export type AdmissionStatusFilter = (typeof ADMISSION_STATUSES)[number];
export type UniversityTypeFilter = (typeof UNIVERSITY_TYPES)[number];
export type SortOption = (typeof SORT_OPTIONS)[number];

export type UniversityFilters = {
  q: string;
  state: string | null;
  city: string | null;
  course: string | null;
  type: UniversityTypeFilter | null;
  fee: FeeBand | null;
  rank: RankBand | null;
  placement: PlacementBand | null;
  hostel: HostelChoice | null;
  status: AdmissionStatusFilter | null;
  sort: SortOption;
  page: number;
};

export const EMPTY_FILTERS: UniversityFilters = {
  q: "",
  state: null,
  city: null,
  course: null,
  type: null,
  fee: null,
  rank: null,
  placement: null,
  hostel: null,
  status: null,
  sort: "recommended",
  page: 1,
};

/** What Next hands a page as `searchParams`. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Repeated parameters (?state=a&state=b) keep the first value. */
function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function oneOf<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
): T | null {
  const candidate = single(value).toLowerCase();
  return allowed.includes(candidate as T) ? (candidate as T) : null;
}

/** Slugs come from our own data, so anything that isn't slug-shaped is dropped. */
function slug(value: string | string[] | undefined): string | null {
  const candidate = single(value).toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidate) ? candidate : null;
}

/** Free text is capped: a very long "search" is a mistake or an attack, not a query. */
export const MAX_QUERY_LENGTH = 100;

export function parseFilters(params: RawSearchParams): UniversityFilters {
  const pageNumber = Number.parseInt(single(params.page), 10);

  return {
    q: single(params.q).slice(0, MAX_QUERY_LENGTH),
    state: slug(params.state),
    city: slug(params.city),
    course: slug(params.course),
    type: oneOf(params.type, UNIVERSITY_TYPES),
    fee: oneOf(params.fee, FEE_BANDS),
    rank: oneOf(params.rank, RANK_BANDS),
    placement: oneOf(params.placement, PLACEMENT_BANDS),
    hostel: oneOf(params.hostel, HOSTEL_CHOICES),
    status: oneOf(params.status, ADMISSION_STATUSES),
    sort: oneOf(params.sort, SORT_OPTIONS) ?? "recommended",
    page: Number.isFinite(pageNumber) && pageNumber > 1 ? pageNumber : 1,
  };
}

/**
 * Back to query-string values, leaving out everything at its default so shared
 * links stay short and one result list has one address (good for SEO).
 */
export function filtersToQuery(
  filters: UniversityFilters,
): Record<string, string> {
  const query: Record<string, string> = {};

  if (filters.q) query.q = filters.q;
  if (filters.state) query.state = filters.state;
  if (filters.city) query.city = filters.city;
  if (filters.course) query.course = filters.course;
  if (filters.type) query.type = filters.type;
  if (filters.fee) query.fee = filters.fee;
  if (filters.rank) query.rank = filters.rank;
  if (filters.placement) query.placement = filters.placement;
  if (filters.hostel) query.hostel = filters.hostel;
  if (filters.status) query.status = filters.status;
  if (filters.sort !== "recommended") query.sort = filters.sort;
  if (filters.page > 1) query.page = String(filters.page);

  return query;
}

/**
 * A link to the same list with some filters changed. Changing a filter always
 * returns to page 1 — page 3 of the old filters is meaningless under new ones.
 */
export function filtersHref(
  basePath: string,
  filters: UniversityFilters,
  changes: Partial<UniversityFilters> = {},
): string {
  const changesOtherThanPage = Object.keys(changes).some(
    (key) => key !== "page",
  );
  const next: UniversityFilters = {
    ...filters,
    ...changes,
    page: changes.page ?? (changesOtherThanPage ? 1 : filters.page),
  };

  const query = new URLSearchParams(filtersToQuery(next)).toString();
  return query ? `${basePath}?${query}` : basePath;
}

/** The filters that narrow the list — sorting and paging don't. */
const NARROWING_KEYS = [
  "q",
  "state",
  "city",
  "course",
  "type",
  "fee",
  "rank",
  "placement",
  "hostel",
  "status",
] as const satisfies readonly (keyof UniversityFilters)[];

/** True when the visitor has narrowed the list in any way. */
export function hasActiveFilters(filters: UniversityFilters): boolean {
  return activeFilterCount(filters) > 0;
}

/**
 * URLs use dashes (`state-public`), the database uses underscores
 * (`state_public`). Keeping the two apart means a database enum can be renamed
 * without breaking links people have already shared.
 */
export function toDbValue(value: string): string {
  return value.replaceAll("-", "_");
}

export function toUrlValue(value: string): string {
  return value.replaceAll("_", "-");
}

/** How many filters are on — shown on the mobile "Filters" button. */
export function activeFilterCount(filters: UniversityFilters): number {
  return NARROWING_KEYS.filter((key) => Boolean(filters[key])).length;
}
