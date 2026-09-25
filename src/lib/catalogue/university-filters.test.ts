import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  ADMISSION_STATUSES,
  EMPTY_FILTERS,
  filtersHref,
  filtersToQuery,
  hasActiveFilters,
  MARKS_BAND_UPPER,
  MAX_QUERY_LENGTH,
  parseFilters,
  toDbValue,
  toUrlValue,
  UNIVERSITY_TYPES,
} from "./university-filters";

describe("parseFilters", () => {
  it("reads a full search URL", () => {
    expect(
      parseFilters({
        q: "btech cse",
        state: "odisha",
        city: "bhubaneswar",
        course: "btech-cse",
        type: "private",
        fee: "12l-16l",
        rank: "top-100",
        placement: "80",
        hostel: "yes",
        status: "open",
        sort: "fee-low",
        page: "3",
      }),
    ).toEqual({
      q: "btech cse",
      state: "odisha",
      city: "bhubaneswar",
      course: "btech-cse",
      type: "private",
      fee: "12l-16l",
      marksBand: null,
      jee: null,
      region: null,
      route: null,
      marks: null,
      jeeRank: null,
      jeePercentile: null,
      rank: "top-100",
      placement: "80",
      hostel: "yes",
      status: "open",
      sort: "fee-low",
      page: 3,
    });
  });

  it("returns the defaults for an empty URL", () => {
    expect(parseFilters({})).toEqual(EMPTY_FILTERS);
  });

  it("ignores values it doesn't recognise instead of failing", () => {
    expect(
      parseFilters({
        type: "made-up",
        fee: "free",
        rank: "top-1",
        placement: "101",
        hostel: "maybe",
        status: "pending",
        sort: "cheapest",
      }),
    ).toEqual(EMPTY_FILTERS);
  });

  it("ignores slugs that aren't slug-shaped (SQL, paths, spaces)", () => {
    expect(
      parseFilters({
        state: "odisha'; drop table universities;--",
        city: "../../etc/passwd",
        course: "b tech",
      }),
    ).toMatchObject({ state: null, city: null, course: null });
  });

  it("accepts a filter whatever case it arrives in", () => {
    expect(parseFilters({ type: "Private", state: "Odisha" })).toMatchObject({
      type: "private",
      state: "odisha",
    });
  });

  it("keeps the first value when a parameter is repeated", () => {
    expect(parseFilters({ state: ["odisha", "bihar"] }).state).toBe("odisha");
  });

  it("trims the search text and caps its length", () => {
    expect(parseFilters({ q: "  kiit  " }).q).toBe("kiit");
    expect(parseFilters({ q: "x".repeat(500) }).q).toHaveLength(
      MAX_QUERY_LENGTH,
    );
  });

  it.each(["0", "-2", "abc", "1.5", ""])(
    "falls back to page 1 for page=%s",
    (page) => {
      expect(parseFilters({ page }).page).toBe(1);
    },
  );
});

describe("filtersToQuery", () => {
  it("leaves out everything at its default, so one list has one address", () => {
    expect(filtersToQuery(EMPTY_FILTERS)).toEqual({});
  });

  it("keeps only what the visitor chose", () => {
    expect(
      filtersToQuery({ ...EMPTY_FILTERS, state: "odisha", sort: "fee-low" }),
    ).toEqual({ state: "odisha", sort: "fee-low" });
  });

  it("survives a round trip through the URL", () => {
    const filters = {
      ...EMPTY_FILTERS,
      q: "kiit",
      course: "btech-cse",
      hostel: "yes" as const,
      page: 4,
    };
    expect(parseFilters(filtersToQuery(filters))).toEqual(filters);
  });
});

describe("filtersHref", () => {
  it("links to the plain list when nothing is chosen", () => {
    expect(filtersHref("/universities", EMPTY_FILTERS)).toBe("/universities");
  });

  it("adds the chosen filter to the address", () => {
    expect(
      filtersHref("/universities", EMPTY_FILTERS, { state: "odisha" }),
    ).toBe("/universities?state=odisha");
  });

  it("returns to page 1 when a filter changes", () => {
    expect(
      filtersHref(
        "/universities",
        { ...EMPTY_FILTERS, page: 5 },
        { type: "private" },
      ),
    ).toBe("/universities?type=private");
  });

  it("keeps the filters when only the page changes", () => {
    expect(
      filtersHref(
        "/universities",
        { ...EMPTY_FILTERS, state: "odisha" },
        { page: 2 },
      ),
    ).toBe("/universities?state=odisha&page=2");
  });

  it("removes a filter when it is set back to nothing", () => {
    expect(
      filtersHref(
        "/universities",
        { ...EMPTY_FILTERS, state: "odisha", city: "bhubaneswar" },
        { city: null },
      ),
    ).toBe("/universities?state=odisha");
  });

  it("works from a state or city listing address too", () => {
    expect(
      filtersHref("/universities/state/odisha", EMPTY_FILTERS, {
        hostel: "yes",
      }),
    ).toBe("/universities/state/odisha?hostel=yes");
  });
});

describe("database and URL spellings", () => {
  it("swaps dashes for underscores and back", () => {
    expect(toDbValue("state-public")).toBe("state_public");
    expect(toUrlValue("opening_soon")).toBe("opening-soon");
  });

  it("leaves single-word values alone", () => {
    expect(toDbValue("private")).toBe("private");
    expect(toUrlValue("open")).toBe("open");
  });

  it("round-trips every university type and admission status", () => {
    for (const value of [...UNIVERSITY_TYPES, ...ADMISSION_STATUSES]) {
      expect(toUrlValue(toDbValue(value))).toBe(value);
    }
  });
});

describe("hasActiveFilters / activeFilterCount", () => {
  it("does not count sorting or paging as narrowing the list", () => {
    const filters = { ...EMPTY_FILTERS, sort: "rank" as const, page: 3 };
    expect(hasActiveFilters(filters)).toBe(false);
    expect(activeFilterCount(filters)).toBe(0);
  });

  it("counts each chosen filter, including the search text", () => {
    const filters = {
      ...EMPTY_FILTERS,
      q: "kiit",
      state: "odisha",
      hostel: "yes" as const,
    };
    expect(hasActiveFilters(filters)).toBe(true);
    expect(activeFilterCount(filters)).toBe(3);
  });
});

describe("region, admission route and 12th % filters", () => {
  it("reads them and writes them back", () => {
    const filters = parseFilters({
      region: "delhi-ncr",
      route: "university-exam",
      marks: "72.5",
    });
    expect(filters.region).toBe("delhi-ncr");
    expect(filters.route).toBe("university-exam");
    expect(filters.marks).toBe(72.5);
    expect(filtersToQuery(filters)).toEqual({
      region: "delhi-ncr",
      route: "university-exam",
      marks: "72.5",
    });
    expect(activeFilterCount(filters)).toBe(3);
  });

  it("ignores values that aren't allowed", () => {
    const filters = parseFilters({ region: "north", route: "x", marks: "150" });
    expect(filters.region).toBeNull();
    expect(filters.route).toBeNull();
    expect(filters.marks).toBeNull();
    expect(parseFilters({ marks: "abc" }).marks).toBeNull();
    expect(parseFilters({ marks: "0" }).marks).toBeNull();
  });
});

describe("JEE rank and percentile filters", () => {
  it("reads a whole rank and a percentile, and writes them back", () => {
    const filters = parseFilters({
      jeeRank: "45000",
      jeePercentile: "96.5432109",
    });
    expect(filters.jeeRank).toBe(45000);
    expect(filters.jeePercentile).toBe(96.5432109);
    expect(filtersToQuery(filters)).toEqual({
      jeeRank: "45000",
      jeePercentile: "96.5432109",
    });
    expect(activeFilterCount(filters)).toBe(2);
  });

  it("ignores anything that is not a rank or a percentile", () => {
    expect(parseFilters({ jeeRank: "0" }).jeeRank).toBeNull();
    expect(parseFilters({ jeeRank: "12.5" }).jeeRank).toBeNull();
    expect(parseFilters({ jeeRank: "99999999" }).jeeRank).toBeNull();
    expect(parseFilters({ jeePercentile: "100.5" }).jeePercentile).toBeNull();
    expect(parseFilters({ jeePercentile: "abc" }).jeePercentile).toBeNull();
    expect(parseFilters({ jeePercentile: "100" }).jeePercentile).toBe(100);
  });
});

describe("the client's bands", () => {
  it("reads the budget, 12th % and JEE percentile bands", () => {
    const filters = parseFilters({
      fee: "16l-20l",
      marksBand: "75-90",
      jee: "85-95",
      region: "odisha",
      route: "merit",
    });
    expect(filters).toMatchObject({
      fee: "16l-20l",
      marksBand: "75-90",
      jee: "85-95",
      region: "odisha",
      route: "merit",
    });
    expect(filtersToQuery(filters)).toEqual({
      fee: "16l-20l",
      marksBand: "75-90",
      jee: "85-95",
      region: "odisha",
      route: "merit",
    });
    expect(activeFilterCount(filters)).toBe(5);
  });

  it("ignores a band the client did not list", () => {
    const filters = parseFilters({
      fee: "1l-3l", // a finer band, only for the enquiry form
      marksBand: "50-60",
      jee: "top",
      route: "no-jee",
    });
    expect(filters.fee).toBeNull();
    expect(filters.marksBand).toBeNull();
    expect(filters.jee).toBeNull();
    expect(filters.route).toBeNull();
  });

  it("has an upper bound for every 12th % band, ending at 100", () => {
    expect(MARKS_BAND_UPPER["lt-60"]).toBeLessThan(60);
    expect(MARKS_BAND_UPPER["90-plus"]).toBe(100);
  });
});
