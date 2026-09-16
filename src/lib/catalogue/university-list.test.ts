import { describe, expect, it } from "vitest";

import {
  paginate,
  sortUniversities,
  type SortableUniversity,
} from "./university-list";

function university(
  name: string,
  overrides: Partial<SortableUniversity> = {},
): SortableUniversity {
  return { name, nirfRank: null, feeMin: null, feeMax: null, ...overrides };
}

describe("sortUniversities", () => {
  const ranked = university("Ranked 20", { nirfRank: 20 });
  const topRanked = university("Ranked 5", { nirfRank: 5 });
  const unranked = university("Aardvark Institute");

  it("recommends ranked colleges first, best rank first", () => {
    expect(
      sortUniversities([unranked, ranked, topRanked], "recommended").map(
        (u) => u.name,
      ),
    ).toEqual(["Ranked 5", "Ranked 20", "Aardvark Institute"]);
  });

  it("never lets an unranked college outrank a ranked one, even alphabetically", () => {
    const sorted = sortUniversities([unranked, ranked], "rank");
    expect(sorted[0]?.name).toBe("Ranked 20");
  });

  it("sorts unranked colleges among themselves by name", () => {
    expect(
      sortUniversities(
        [university("Zenith"), university("Acme"), university("Meridian")],
        "recommended",
      ).map((u) => u.name),
    ).toEqual(["Acme", "Meridian", "Zenith"]);
  });

  it("sorts by lowest fee first, with unknown fees last", () => {
    expect(
      sortUniversities(
        [
          university("No fee listed"),
          university("Dear", { feeMin: 400000 }),
          university("Cheap", { feeMin: 90000 }),
        ],
        "fee-low",
      ).map((u) => u.name),
    ).toEqual(["Cheap", "Dear", "No fee listed"]);
  });

  it("sorts by highest fee first, still with unknown fees last", () => {
    expect(
      sortUniversities(
        [
          university("Cheap", { feeMax: 90000 }),
          university("No fee listed"),
          university("Dear", { feeMax: 400000 }),
        ],
        "fee-high",
      ).map((u) => u.name),
    ).toEqual(["Dear", "Cheap", "No fee listed"]);
  });

  it("breaks ties by name, so the same search always looks the same", () => {
    expect(
      sortUniversities(
        [
          university("Beta", { nirfRank: 10 }),
          university("Alpha", { nirfRank: 10 }),
        ],
        "rank",
      ).map((u) => u.name),
    ).toEqual(["Alpha", "Beta"]);
  });

  it("leaves the original list untouched", () => {
    const list = [university("Zenith"), university("Acme")];
    sortUniversities(list, "recommended");
    expect(list.map((u) => u.name)).toEqual(["Zenith", "Acme"]);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 25 }, (_, index) => index + 1);

  it("returns the first page by default", () => {
    const page = paginate(items, 1, 10);
    expect(page).toMatchObject({ page: 1, pageCount: 3, total: 25 });
    expect(page.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("returns a middle page", () => {
    expect(paginate(items, 2, 10).items).toEqual([
      11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    ]);
  });

  it("returns the last, shorter page", () => {
    expect(paginate(items, 3, 10).items).toEqual([21, 22, 23, 24, 25]);
  });

  it("shows the last page rather than nothing when the page is past the end", () => {
    const page = paginate(items, 99, 10);
    expect(page.page).toBe(3);
    expect(page.items).toEqual([21, 22, 23, 24, 25]);
  });

  it("copes with an empty list", () => {
    expect(paginate([], 1, 10)).toEqual({
      items: [],
      page: 1,
      pageCount: 1,
      total: 0,
    });
  });
});
