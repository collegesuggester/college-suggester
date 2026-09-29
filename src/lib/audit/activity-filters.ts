/**
 * The activity page's filters (A22), read from and written back to the
 * address bar, so a view ("everything Priya changed last week") can be
 * bookmarked and shared. Anything unrecognised is ignored rather than an
 * error. Pure, so it is unit-tested.
 */

import { type EntityType, isEntityType } from "./areas";

export type ActivityFilters = {
  /** Words in the summary or the record's name. */
  q: string;
  area: EntityType | null;
  /** One record's history, e.g. a university's (with `area`). */
  entityId: string | null;
  /** Who did it (a user id). */
  actor: string | null;
  /** "2026-09-01", inclusive, in India time. */
  from: string | null;
  to: string | null;
  page: number;
};

export const EMPTY_ACTIVITY_FILTERS: ActivityFilters = {
  q: "",
  area: null,
  entityId: null,
  actor: null,
  from: null,
  to: null,
  page: 1,
};

export const ACTIVITY_PAGE_SIZE = 50;
export const MAX_ACTIVITY_QUERY = 100;

type Raw = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Ids are uuids; a few records (settings, pages) use a slug or key. */
const ENTITY_ID = /^[a-z0-9_-]{1,100}$/i;

function day(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : value;
}

export function parseActivityFilters(params: Raw): ActivityFilters {
  const area = single(params.area);
  const entityId = single(params.entity);
  const actor = single(params.actor);
  const page = Number.parseInt(single(params.page), 10);
  const parsedArea = isEntityType(area) ? area : null;
  return {
    q: single(params.q).slice(0, MAX_ACTIVITY_QUERY),
    area: parsedArea,
    // A record's history only makes sense with its kind.
    entityId: parsedArea && ENTITY_ID.test(entityId) ? entityId : null,
    actor: UUID.test(actor) ? actor.toLowerCase() : null,
    from: day(single(params.from)),
    to: day(single(params.to)),
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

export function activityQuery(
  filters: ActivityFilters,
): Record<string, string> {
  const query: Record<string, string> = {};
  if (filters.q) query.q = filters.q;
  if (filters.area) query.area = filters.area;
  if (filters.entityId) query.entity = filters.entityId;
  if (filters.actor) query.actor = filters.actor;
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  if (filters.page > 1) query.page = String(filters.page);
  return query;
}

/** The same view with some filters changed; a new filter starts at page 1. */
export function activityHref(
  filters: ActivityFilters,
  changes: Partial<ActivityFilters> = {},
): string {
  const onlyPage = Object.keys(changes).every((key) => key === "page");
  const next = {
    ...filters,
    ...changes,
    page: changes.page ?? (onlyPage ? filters.page : 1),
  };
  const query = new URLSearchParams(activityQuery(next)).toString();
  return query ? `/admin/activity?${query}` : "/admin/activity";
}

/**
 * The time window in UTC for "from" and "to" days in India time (UTC+5:30):
 * a day runs from 18:30 UTC the evening before.
 */
export function activityWindow(filters: Pick<ActivityFilters, "from" | "to">): {
  gte?: Date;
  lt?: Date;
} {
  const IST_OFFSET_MS = 330 * 60_000;
  const start = (value: string) =>
    new Date(new Date(`${value}T00:00:00Z`).getTime() - IST_OFFSET_MS);
  const window: { gte?: Date; lt?: Date } = {};
  if (filters.from) window.gte = start(filters.from);
  if (filters.to) {
    window.lt = new Date(start(filters.to).getTime() + 24 * 60 * 60_000);
  }
  return window;
}

/** A link to one record's history, e.g. from a university's edit page. */
export function historyHref(area: EntityType, entityId: string): string {
  return activityHref(EMPTY_ACTIVITY_FILTERS, { area, entityId });
}
