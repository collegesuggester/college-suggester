import { describe, expect, it } from "vitest";

import { type ImportLookups, planImport, type RawSheet } from "./plan";
import { COLUMNS, SHEETS } from "./template";

/** A sheet from heading → value objects; missing cells are blank. */
function sheet(
  key: keyof typeof SHEETS,
  rows: Record<string, unknown>[],
): RawSheet {
  const headings = Object.values(COLUMNS[key]);
  return {
    name: SHEETS[key],
    data: [
      headings.map((heading, i) => (i === 0 ? `${heading} *` : heading)),
      ...rows.map((row) => headings.map((heading) => row[heading] ?? null)),
    ],
  };
}

const U = COLUMNS.universities;
const C = COLUMNS.courses;

function lookups(overrides: Partial<ImportLookups> = {}): ImportLookups {
  return {
    courseSlugByName: new Map([
      ["b.tech - computer science (cse)", "btech-cse"],
      ["mba", "mba"],
    ]),
    examSlugByName: new Map([["jee main", "jee-main"]]),
    stateSlugByName: new Map([["odisha", "odisha"]]),
    existingUniversities: new Map(),
    takenSlugs: new Set(),
    ...overrides,
  };
}

const hiddenRow = {
  [U.name]: "Kalinga Institute of Industrial Technology",
  [U.show]: "No - Hidden",
  [U.shortName]: "KIIT",
  [U.type]: "Deemed-to-be University",
  [U.state]: "Odisha",
  [U.city]: "Bhubaneswar",
  [U.websiteUrl]: "https://kiit.ac.in",
};

const liveRow = {
  ...hiddenRow,
  [U.show]: "Yes - Live",
  [U.hostel]: "Boys & Girls",
  [U.admissionStatus]: "Open",
  [U.overviewShort]: "A deemed university in Bhubaneswar.",
  [U.withoutDonationClaim]: "No",
  [U.dataSourceUrls]: "https://kiit.ac.in; https://nirfindia.org",
  [U.lastVerifiedOn]: new Date("2026-09-01T00:00:00Z"),
  [U.verifiedBy]: "Asha",
  [U.approvals]: "UGC; AICTE",
};

const courseRow = {
  [C.university]: hiddenRow[U.name],
  [C.course]: "B.Tech - Computer Science (CSE)",
  [C.durationYears]: 4,
  [C.mode]: "Full-time",
  [C.totalFee]: 1_600_000,
  [C.eligibilityText]: "10+2 with PCM",
  [C.minPercentGeneral]: 60,
  [C.exams]: "JEE Main; University's own test",
  [C.dataSourceUrl]: "https://kiit.ac.in/fees",
  [C.lastVerifiedOn]: "01-09-2026",
};

function run(sheets: RawSheet[], extra?: Partial<ImportLookups>) {
  return planImport(sheets, lookups(extra));
}

const errors = (result: ReturnType<typeof run>) =>
  result.issues.filter((issue) => issue.level === "error");

describe("universities", () => {
  it("reads a hidden row with just the essentials", () => {
    const result = run([sheet("universities", [hiddenRow])]);
    expect(errors(result)).toEqual([]);
    const [university] = result.plan.universities;
    expect(university).toMatchObject({
      visibility: "hidden",
      existingId: null,
      slug: "kiit-bhubaneswar",
    });
    expect(university?.values.type).toBe("deemed");
    expect(result.summary.universitiesAdded).toBe(1);
  });

  it("turns the template's words and lists into values", () => {
    const result = run([sheet("universities", [liveRow])]);
    expect(errors(result)).toEqual([]);
    const values = result.plan.universities[0]!.values;
    expect(values.hostel).toBe("both");
    expect(values.admissionStatus).toBe("open");
    expect(values.approvals).toEqual(["UGC", "AICTE"]);
    expect(values.dataSourceUrls).toEqual([
      "https://kiit.ac.in",
      "https://nirfindia.org",
    ]);
    expect(values.lastVerifiedOn).toBe("2026-09-01");
  });

  it("needs every orange column before a university can go live", () => {
    const result = run([
      sheet("universities", [{ ...hiddenRow, [U.show]: "Yes - Live" }]),
    ]);
    const columns = errors(result).map((issue) => issue.column);
    expect(columns).toEqual(
      expect.arrayContaining([
        U.hostel,
        U.admissionStatus,
        U.overviewShort,
        U.dataSourceUrls,
        U.lastVerifiedOn,
        U.verifiedBy,
      ]),
    );
  });

  it("says which row and column is wrong, in the template's words", () => {
    const result = run([
      sheet("universities", [
        hiddenRow,
        {
          ...hiddenRow,
          [U.name]: "Second",
          [U.pincode]: "12",
          [U.type]: "College-ish",
        },
      ]),
    ]);
    expect(errors(result)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sheet: "Universities",
          row: 3,
          column: U.pincode,
          message: "PIN code must be 6 digits.",
        }),
        expect.objectContaining({
          row: 3,
          column: U.type,
          message: expect.stringMatching(/isn't one of the choices/),
        }),
      ]),
    );
  });

  it("skips the example row and blank rows", () => {
    const result = run([
      sheet("universities", [
        { ...hiddenRow, [U.name]: "Sample Institute (EXAMPLE ROW)" },
        {},
        hiddenRow,
      ]),
    ]);
    expect(result.plan.universities).toHaveLength(1);
    expect(result.plan.universities[0]!.row).toBe(4);
  });

  it("refuses the same university twice", () => {
    const result = run([sheet("universities", [hiddenRow, hiddenRow])]);
    expect(errors(result)[0]?.message).toMatch(/already on row 2/);
  });

  it("updates a university already on the site, keeping its address", () => {
    const result = run([sheet("universities", [hiddenRow])], {
      existingUniversities: new Map([
        [
          "kalinga institute of industrial technology",
          {
            id: "u1",
            slug: "kiit",
            visibility: "live",
            archived: false,
            courseSlugs: [],
            counts: { dates: 0, scholarships: 0, faqs: 0 },
          },
        ],
      ]),
    });
    expect(result.plan.universities[0]).toMatchObject({
      existingId: "u1",
      slug: "kiit",
    });
    expect(result.summary.universitiesUpdated).toBe(1);
  });

  it("won't change an archived university until it is restored", () => {
    const result = run([sheet("universities", [hiddenRow])], {
      existingUniversities: new Map([
        [
          "kalinga institute of industrial technology",
          {
            id: "u1",
            slug: "kiit",
            visibility: "hidden",
            archived: true,
            courseSlugs: [],
            counts: { dates: 0, scholarships: 0, faqs: 0 },
          },
        ],
      ]),
    });
    expect(errors(result)[0]?.message).toMatch(/archived.*Restore it/);
    expect(result.plan.universities).toEqual([]);
  });

  it("won't give a new university an address someone else has", () => {
    const result = run([sheet("universities", [hiddenRow])], {
      takenSlugs: new Set(["kiit-bhubaneswar"]),
    });
    expect(errors(result)[0]).toMatchObject({
      column: U.shortName,
      message: expect.stringMatching(/already used/),
    });
  });

  it("warns that image file names aren't imported", () => {
    const result = run([
      sheet("universities", [{ ...hiddenRow, [U.logoFile]: "kiit.png" }]),
    ]);
    expect(result.issues).toEqual([
      expect.objectContaining({ level: "warning", column: U.logoFile }),
    ]);
  });

  it("explains a file that isn't the template", () => {
    const result = run([{ name: "Sheet1", data: [["Name"]] }]);
    expect(errors(result)[0]?.message).toMatch(/no "Universities" sheet/);

    const wrongHeadings = run([
      { name: "Universities", data: [["University Name", "City"]] },
    ]);
    expect(errors(wrongHeadings)[0]?.message).toMatch(/Missing columns/);
  });
});

describe("courses", () => {
  it("links a course to its university and reads its fee", () => {
    const result = run([
      sheet("universities", [hiddenRow]),
      sheet("courses", [courseRow]),
    ]);
    expect(errors(result)).toEqual([]);
    expect(result.plan.courses[0]).toMatchObject({
      universityKey: "kalinga institute of industrial technology",
      live: false,
    });
    expect(result.plan.courses[0]!.values).toMatchObject({
      courseSlug: "btech-cse",
      totalFee: 1_600_000,
      exams: ["jee-main"],
      lastVerifiedOn: "2026-09-01",
    });
  });

  it("goes live with a live university when its fees are checked", () => {
    const result = run([
      sheet("universities", [liveRow]),
      sheet("courses", [courseRow]),
    ]);
    expect(errors(result)).toEqual([]);
    expect(result.plan.courses[0]!.live).toBe(true);
    expect(result.summary.coursesLive).toBe(1);
  });

  it("leaves out exams it doesn't know, with a warning", () => {
    const result = run([
      sheet("universities", [hiddenRow]),
      sheet("courses", [courseRow]),
    ]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        level: "warning",
        column: C.exams,
        message: expect.stringMatching(/University's own test/),
      }),
    ]);
  });

  it("refuses a course not in the catalogue", () => {
    const result = run([
      sheet("universities", [hiddenRow]),
      sheet("courses", [{ ...courseRow, [C.course]: "B.Sc Astrology" }]),
    ]);
    expect(errors(result)[0]).toMatchObject({
      column: C.course,
      message: expect.stringMatching(/isn't in the course list/),
    });
  });

  it("refuses a course for a university that doesn't exist anywhere", () => {
    const result = run([
      sheet("universities", []),
      sheet("courses", [
        { ...courseRow, [C.university]: "Nowhere University" },
      ]),
    ]);
    expect(errors(result)[0]?.message).toMatch(/No university called/);
  });

  it("points to the university's own row when that row has problems", () => {
    const result = run([
      sheet("universities", [{ ...hiddenRow, [U.websiteUrl]: "" }]),
      sheet("courses", [courseRow]),
    ]);
    expect(
      errors(result).find((issue) => issue.sheet === "Courses Offered")
        ?.message,
    ).toMatch(/on row 2 of the Universities sheet first/);
  });

  it("refuses the same course twice at one university", () => {
    const result = run([
      sheet("universities", [hiddenRow]),
      sheet("courses", [courseRow, courseRow]),
    ]);
    expect(errors(result)[0]?.message).toMatch(/already on row 2/);
  });

  it("needs eligibility and the checked date for a live university", () => {
    const result = run([
      sheet("universities", [liveRow]),
      sheet("courses", [
        { ...courseRow, [C.eligibilityText]: "", [C.lastVerifiedOn]: "" },
      ]),
    ]);
    expect(errors(result).map((issue) => issue.column)).toEqual(
      expect.arrayContaining([C.eligibilityText, C.lastVerifiedOn]),
    );
  });
});

describe("dates, scholarships and FAQs", () => {
  const D = COLUMNS.dates;

  it("reads them and counts what they replace", () => {
    const result = run(
      [
        // Nothing new: these belong to a university already on the site.
        sheet("universities", []),
        sheet("dates", [
          {
            [D.university]: hiddenRow[U.name],
            [D.event]: "Application Last Date",
            [D.date]: "31-05-2027",
            [D.isTentative]: "Yes",
          },
        ]),
        sheet("scholarships", [
          {
            [COLUMNS.scholarships.university]: hiddenRow[U.name],
            [COLUMNS.scholarships.name]: "Merit award",
            [COLUMNS.scholarships.criteria]: "90%+",
            [COLUMNS.scholarships.benefit]: "50% off",
          },
        ]),
        sheet("faqs", [
          {
            [COLUMNS.faqs.university]: hiddenRow[U.name],
            [COLUMNS.faqs.question]: "Hostel?",
            [COLUMNS.faqs.answer]: "Yes.",
          },
        ]),
      ],
      {
        existingUniversities: new Map([
          [
            "kalinga institute of industrial technology",
            {
              id: "u1",
              slug: "kiit",
              visibility: "hidden",
              archived: false,
              courseSlugs: [],
              counts: { dates: 3, scholarships: 0, faqs: 5 },
            },
          ],
        ]),
      },
    );
    expect(errors(result)).toEqual([]);
    expect(result.plan.dates[0]).toMatchObject({
      event: "application_last_date",
      date: "2027-05-31",
      isTentative: true,
      courseSlug: null,
    });
    expect(result.plan.existingIds).toEqual({
      "kalinga institute of industrial technology": "u1",
    });
    expect(result.summary.replaced).toEqual({
      dates: 3,
      scholarships: 0,
      faqs: 5,
    });
  });

  it("only accepts a course the university offers", () => {
    const result = run([
      sheet("universities", [hiddenRow]),
      sheet("courses", [courseRow]),
      sheet("dates", [
        {
          [D.university]: hiddenRow[U.name],
          [D.event]: "Entrance Exam",
          [D.date]: "01-04-2027",
          [D.course]: "MBA",
        },
      ]),
    ]);
    expect(errors(result)[0]).toMatchObject({
      sheet: "Important Dates",
      column: D.course,
    });
  });
});
