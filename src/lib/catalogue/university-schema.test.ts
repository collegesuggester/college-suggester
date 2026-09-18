import { describe, expect, it } from "vitest";

import {
  liveBlockers,
  parseUniversity,
  todayInIndia,
  UNIVERSITY_TYPE_LABELS,
  UNIVERSITY_TYPES,
} from "./university-schema";
import { UNIVERSITY_TYPE_BY_LABEL } from "./university-type";

/** The least an editor has to fill in. */
const minimal = {
  name: "Kalinga Institute of Industrial Technology",
  type: "deemed",
  stateSlug: "odisha",
  city: "Bhubaneswar",
  websiteUrl: "https://kiit.ac.in",
};

function parse(overrides: Record<string, unknown> = {}) {
  return parseUniversity({ ...minimal, ...overrides });
}

function errorsFor(overrides: Record<string, unknown>) {
  const result = parse(overrides);
  if (result.ok) throw new Error("expected errors");
  return result.errors;
}

function valuesFor(overrides: Record<string, unknown> = {}) {
  const result = parse(overrides);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.values;
}

describe("parseUniversity: the minimum", () => {
  it("accepts a name, type, state, city and website", () => {
    const values = valuesFor();
    expect(values.name).toBe(minimal.name);
    expect(values.type).toBe("deemed");
    expect(values.slug).toBeNull();
    expect(values.approvals).toEqual([]);
    expect(values.lastVerifiedOn).toBeNull();
  });

  it.each([
    ["name", "Name is required."],
    ["type", "Choose the type of institution."],
    ["stateSlug", "Choose a state."],
    ["city", "City is required."],
    [
      "websiteUrl",
      "Official website must be a web address, like https://www.example.ac.in.",
    ],
  ])("says what's missing when %s is empty", (field, message) => {
    expect(errorsFor({ [field]: "" })[field as keyof typeof minimal]).toBe(
      message,
    );
  });
});

describe("parseUniversity: tidying what editors type", () => {
  it("adds https:// to a website typed without it", () => {
    expect(valuesFor({ websiteUrl: "www.kiit.ac.in" }).websiteUrl).toBe(
      "https://www.kiit.ac.in",
    );
  });

  it("refuses a website that isn't a web address", () => {
    expect(errorsFor({ websiteUrl: "kiit" }).websiteUrl).toMatch(/web address/);
    expect(errorsFor({ websiteUrl: "ftp://kiit.ac.in" }).websiteUrl).toMatch(
      /web address/,
    );
  });

  it("turns a typed address into a clean slug", () => {
    expect(valuesFor({ slug: "KIIT Bhubaneswar!" }).slug).toBe(
      "kiit-bhubaneswar",
    );
  });

  it("refuses a slug with nothing usable in it", () => {
    expect(errorsFor({ slug: "कीट" }).slug).toMatch(/English letters/);
  });

  it("reads fees written the Indian way", () => {
    const values = valuesFor({
      hostelFeeMin: "₹ 80,000",
      hostelFeeMax: "1,20,000",
    });
    expect(values.hostelFeeMin).toBe(80_000);
    expect(values.hostelFeeMax).toBe(120_000);
  });

  it("reads lists one per line, dropping blanks and repeats", () => {
    expect(
      valuesFor({ approvals: "UGC\n\n  AICTE \nUGC\r\nNAAC" }).approvals,
    ).toEqual(["UGC", "AICTE", "NAAC"]);
  });

  it("drops spaces from a PIN code", () => {
    expect(valuesFor({ pincode: "751 024" }).pincode).toBe("751024");
  });

  it("keeps decimals where they make sense", () => {
    const values = valuesFor({
      campusAcres: "25.5",
      placementPercent: "92.4",
      highestPackageLpa: "62.5",
    });
    expect(values.campusAcres).toBe(25.5);
    expect(values.placementPercent).toBe(92.4);
    expect(values.highestPackageLpa).toBe(62.5);
  });
});

describe("parseUniversity: the database's rules, caught with a clear message", () => {
  it.each([
    [{ establishedYear: "1750" }, "establishedYear", /less than 1800/],
    [{ establishedYear: "1997.5" }, "establishedYear", /whole number/],
    [
      { establishedYear: String(new Date().getFullYear() + 1) },
      "establishedYear",
      /more than/,
    ],
    [{ pincode: "075102" }, "pincode", /6 digits/],
    [{ nirfRank: "0" }, "nirfRank", /less than 1/],
    [{ placementPercent: "101" }, "placementPercent", /more than 100/],
    [{ highestPackageLpa: "-1" }, "highestPackageLpa", /less than 0/],
    [{ campusAcres: "lots" }, "campusAcres", /must be a number/],
    [{ naacGrade: "a_plus_plus_plus" }, "naacGrade", /valid naac grade/],
  ])("%o → %s", (overrides, field, message) => {
    expect(errorsFor(overrides)[field as never]).toMatch(message);
  });

  it("refuses a lowest hostel fee above the highest", () => {
    expect(
      errorsFor({ hostelFeeMin: "150000", hostelFeeMax: "90000" }).hostelFeeMax,
    ).toMatch(/can't be less than the lowest/);
  });

  it('refuses a "without donation" claim without proof (PLAN-03)', () => {
    expect(errorsFor({ withoutDonationClaim: "on" }).claimProofUrl).toMatch(
      /proof/,
    );
  });

  it('accepts a "without donation" claim with proof', () => {
    const values = valuesFor({
      withoutDonationClaim: "on",
      claimProofUrl: "kiit.ac.in/notice.pdf",
    });
    expect(values.withoutDonationClaim).toBe(true);
    expect(values.claimProofUrl).toBe("https://kiit.ac.in/notice.pdf");
  });

  it("refuses a source that isn't a full web address", () => {
    expect(
      errorsFor({ dataSourceUrls: "https://kiit.ac.in\nthe brochure" })
        .dataSourceUrls,
    ).toMatch(/full web address/);
  });

  it("refuses a verification date in the future", () => {
    expect(errorsFor({ lastVerifiedOn: "2999-01-01" }).lastVerifiedOn).toMatch(
      /future/,
    );
  });

  it("accepts today as the verification date", () => {
    expect(valuesFor({ lastVerifiedOn: todayInIndia() }).lastVerifiedOn).toBe(
      todayInIndia(),
    );
  });

  it("caps long text", () => {
    expect(errorsFor({ overviewShort: "a".repeat(301) }).overviewShort).toMatch(
      /at most 300/,
    );
  });
});

describe("todayInIndia", () => {
  it("is already tomorrow in India late in the UTC evening", () => {
    // 20:00 UTC is 01:30 the next day in India.
    expect(todayInIndia(new Date("2026-09-18T20:00:00Z"))).toBe("2026-09-19");
  });
});

describe("UNIVERSITY_TYPE_LABELS", () => {
  it("names every type with the template's wording", () => {
    for (const type of UNIVERSITY_TYPES) {
      const label = UNIVERSITY_TYPE_LABELS[type];
      expect(
        UNIVERSITY_TYPE_BY_LABEL[
          label as keyof typeof UNIVERSITY_TYPE_BY_LABEL
        ],
      ).toBe(type);
    }
  });
});

describe("liveBlockers", () => {
  const ready = {
    lastVerifiedOn: "2026-09-01",
    dataSourceUrls: ["https://kiit.ac.in"],
    archivedAt: null,
  };

  it("lets a checked college go live", () => {
    expect(liveBlockers(ready)).toEqual([]);
  });

  it("needs a verification date (no guessed data, ADM-10)", () => {
    expect(liveBlockers({ ...ready, lastVerifiedOn: null })).toEqual([
      'Add the date the details were last verified ("Last verified").',
    ]);
  });

  it("needs a source", () => {
    expect(liveBlockers({ ...ready, dataSourceUrls: [] })).toHaveLength(1);
  });

  it("won't put an archived college back on the site", () => {
    expect(liveBlockers({ ...ready, archivedAt: new Date() })[0]).toMatch(
      /archived/,
    );
  });

  it("lists every problem at once, not one per attempt", () => {
    expect(
      liveBlockers({
        lastVerifiedOn: null,
        dataSourceUrls: [],
        archivedAt: null,
      }),
    ).toHaveLength(2);
  });
});
