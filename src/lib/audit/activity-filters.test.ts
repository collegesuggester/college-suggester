import { describe, expect, it } from "vitest";

import {
  activityHref,
  activityQuery,
  activityWindow,
  EMPTY_ACTIVITY_FILTERS,
  historyHref,
  MAX_ACTIVITY_QUERY,
  parseActivityFilters,
} from "./activity-filters";

const ID = "0199a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";

describe("parseActivityFilters", () => {
  it("returns the defaults for an empty address", () => {
    expect(parseActivityFilters({})).toEqual(EMPTY_ACTIVITY_FILTERS);
  });

  it("reads every filter", () => {
    expect(
      parseActivityFilters({
        q: " fee ",
        area: "university",
        entity: ID,
        actor: ID.toUpperCase(),
        from: "2026-09-01",
        to: "2026-09-30",
        page: "2",
      }),
    ).toEqual({
      q: "fee",
      area: "university",
      entityId: ID,
      actor: ID,
      from: "2026-09-01",
      to: "2026-09-30",
      page: 2,
    });
  });

  it("ignores what it doesn't recognise", () => {
    expect(
      parseActivityFilters({
        area: "toString",
        actor: "'; drop table audit_logs;--",
        from: "2026-02-30",
        to: "yesterday",
        page: "-3",
      }),
    ).toEqual(EMPTY_ACTIVITY_FILTERS);
  });

  it("only keeps a record's id together with its kind", () => {
    expect(parseActivityFilters({ entity: ID }).entityId).toBeNull();
    expect(
      parseActivityFilters({ area: "setting", entity: "tracking" }).entityId,
    ).toBe("tracking");
    expect(
      parseActivityFilters({ area: "page", entity: "../../etc" }).entityId,
    ).toBeNull();
  });

  it("caps the search text", () => {
    expect(parseActivityFilters({ q: "x".repeat(500) }).q).toHaveLength(
      MAX_ACTIVITY_QUERY,
    );
  });
});

describe("activityHref", () => {
  it("links to the plain log when nothing is chosen", () => {
    expect(activityHref(EMPTY_ACTIVITY_FILTERS)).toBe("/admin/activity");
  });

  it("round-trips through the address", () => {
    const filters = {
      ...EMPTY_ACTIVITY_FILTERS,
      area: "lead" as const,
      from: "2026-09-01",
      page: 3,
    };
    expect(parseActivityFilters(activityQuery(filters))).toEqual(filters);
  });

  it("goes back to page 1 when a filter changes, not when the page does", () => {
    const filters = { ...EMPTY_ACTIVITY_FILTERS, page: 4 };
    expect(activityHref(filters, { area: "plan" })).toBe(
      "/admin/activity?area=plan",
    );
    expect(activityHref(filters, { page: 5 })).toBe("/admin/activity?page=5");
  });

  it("links to one record's history", () => {
    expect(historyHref("university", ID)).toBe(
      `/admin/activity?area=university&entity=${ID}`,
    );
  });
});

describe("activityWindow", () => {
  it("turns India-time days into a UTC window, including the whole last day", () => {
    expect(activityWindow({ from: "2026-09-25", to: "2026-09-25" })).toEqual({
      gte: new Date("2026-09-24T18:30:00Z"),
      lt: new Date("2026-09-25T18:30:00Z"),
    });
    expect(activityWindow({ from: null, to: null })).toEqual({});
  });
});
