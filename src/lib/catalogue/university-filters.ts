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

import {
  FEE_BANDS,
  type FeeBand,
  SEARCH_BUDGETS,
  type SearchBudget,
} from "./fee-bands";
import { REGIONS, type Region } from "./regions";

// The fee filter and the lead form's budget question share one set of bands.
export { FEE_BANDS, type FeeBand };

export const RANK_BANDS = ["top-100", "top-200", "ranked"] as const;
export const PLACEMENT_BANDS = ["70", "80", "90"] as const;
/** How a student gets in: the client's "Admission" filter. */
/** The client's "12th %" bands, and the top of each (used as "may be eligible"). */
export const MARKS_BANDS = ["lt-60", "60-75", "75-90", "90-plus"] as const;
export type MarksBand = (typeof MARKS_BANDS)[number];
export const MARKS_BAND_UPPER: Record<MarksBand, number> = {
  "lt-60": 59.99,
  "60-75": 75,
  "75-90": 90,
  "90-plus": 100,
};

/** The client's "JEE percentile" bands. */
export const JEE_BANDS = [
  "not-qualified",
  "under-70",
  "70-85",
  "85-95",
  "95-plus",
] as const;
export type JeeBand = (typeof JEE_BANDS)[number];

export const ROUTES = [
  "jee-main",
  "university-exam",
  "merit",
  "counselling",
] as const;
export type Route = (typeof ROUTES)[number];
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
  fee: SearchBudget | null;
  /** "My 12th %" as one of the client's bands; an exact figure below wins. */
  marksBand: MarksBand | null;
  /** "JEE percentile" as a band: colleges that accept JEE Main (or, for not qualified, another route). */
  jee: JeeBand | null;
  region: Region | null;
  route: Route | null;
  /** "My 12th %": colleges whose stated minimum is at or below it. */
  marks: number | null;
  /** "My JEE Main rank": colleges whose last-year cutoff makes it likely or possible. */
  jeeRank: number | null;
  /** The same from a percentile; needs the candidate count setting. */
  jeePercentile: number | null;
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
  marksBand: null,
  jee: null,
  region: null,
  route: null,
  marks: null,
  jeeRank: null,
  jeePercentile: null,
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

/** A percentage from 1 to 100, one decimal at most; anything else is ignored. */
function marks(value: string | string[] | undefined): number | null {
  const text = single(value);
  if (!/^\d{1,3}(\.\d)?$/.test(text)) return null;
  const parsed = Number(text);
  return parsed >= 1 && parsed <= 100 ? parsed : null;
}

/** A JEE rank: a whole number from 1 to 9,999,999. */
function jeeRank(value: string | string[] | undefined): number | null {
  const text = single(value);
  if (!/^[0-9]{1,7}$/.test(text)) return null;
  const parsed = Number(text);
  return parsed >= 1 ? parsed : null;
}

/** A JEE percentile: 0 to 100, up to seven decimals (NTA quotes seven). */
function jeePercentile(value: string | string[] | undefined): number | null {
  const text = single(value);
  if (!/^[0-9]{1,3}(\.[0-9]{1,7})?$/.test(text)) return null;
  const parsed = Number(text);
  return parsed <= 100 ? parsed : null;
}

export function parseFilters(params: RawSearchParams): UniversityFilters {
  const pageNumber = Number.parseInt(single(params.page), 10);

  return {
    q: single(params.q).slice(0, MAX_QUERY_LENGTH),
    state: slug(params.state),
    city: slug(params.city),
    course: slug(params.course),
    type: oneOf(params.type, UNIVERSITY_TYPES),
    fee: oneOf(params.fee, SEARCH_BUDGETS),
    marksBand: oneOf(params.marksBand, MARKS_BANDS),
    jee: oneOf(params.jee, JEE_BANDS),
    region: oneOf(params.region, REGIONS),
    route: oneOf(params.route, ROUTES),
    marks: marks(params.marks),
    jeeRank: jeeRank(params.jeeRank),
    jeePercentile: jeePercentile(params.jeePercentile),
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
  if (filters.marksBand) query.marksBand = filters.marksBand;
  if (filters.jee) query.jee = filters.jee;
  if (filters.region) query.region = filters.region;
  if (filters.route) query.route = filters.route;
  if (filters.marks !== null) query.marks = String(filters.marks);
  if (filters.jeeRank !== null) query.jeeRank = String(filters.jeeRank);
  if (filters.jeePercentile !== null) {
    query.jeePercentile = String(filters.jeePercentile);
  }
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
  "marksBand",
  "jee",
  "region",
  "route",
  "marks",
  "jeeRank",
  "jeePercentile",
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
  return NARROWING_KEYS.filter(
    (key) => filters[key] !== null && filters[key] !== "",
  ).length;
}
