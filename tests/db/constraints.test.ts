import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";

import { testDatabaseUrl } from "./test-database";

// docs/04-database-design.md §4: rules the database must enforce even if
// application code has a bug. Each test tries to save bad data and expects a refusal.

const db = createPrismaClient(testDatabaseUrl());

let stateId: string;
let cityId: string;
let courseId: string;
let seq = 0;

function universityData(overrides: Record<string, unknown> = {}) {
  seq += 1;
  return {
    name: `Test University ${seq}`,
    slug: `test-university-${seq}`,
    type: "private" as const,
    stateId,
    cityId,
    websiteUrl: "https://example.edu",
    ...overrides,
  };
}

beforeAll(async () => {
  const state = await db.state.findUniqueOrThrow({ where: { slug: "odisha" } });
  stateId = state.id;
  const city = await db.city.upsert({
    where: { slug: "test-city" },
    update: {},
    create: { slug: "test-city", stateId, nameI18n: { en: "Test City" } },
  });
  cityId = city.id;
  const course = await db.course.findUniqueOrThrow({
    where: { slug: "btech-cse" },
  });
  courseId = course.id;
});

afterAll(async () => {
  await db.faq.deleteMany({ where: { university: { cityId } } });
  await db.university.deleteMany({ where: { cityId } });
  await db.city.deleteMany({ where: { slug: "test-city" } });
  await db.language.deleteMany({ where: { code: "ta" } });
  await db.universityGroup.deleteMany({
    where: { slug: { startsWith: "test-group-" } },
  });
  await db.course.deleteMany({
    where: { slug: { startsWith: "test-catalogue-course-" } },
  });
  await db.catalogueImport.deleteMany({
    where: { createdBy: { email: { startsWith: "import-" } } },
  });
  await db.user.deleteMany({ where: { email: { startsWith: "import-" } } });
  await db.$disconnect();
});

describe("universities", () => {
  it("accepts a valid university", async () => {
    const created = await db.university.create({ data: universityData() });
    expect(created.visibility).toBe("hidden"); // new universities start hidden (ADM-08)
  });

  it("rejects a duplicate slug", async () => {
    const data = universityData();
    await db.university.create({ data });
    await expect(
      db.university.create({ data: { ...data, name: "Another name" } }),
    ).rejects.toThrow(/Unique constraint/i);
  });

  it('rejects a "Without Donation" claim without proof (PLAN-03)', async () => {
    await expect(
      db.university.create({
        data: universityData({ withoutDonationClaim: true }),
      }),
    ).rejects.toThrow(/universities_claim_needs_proof/);
  });

  it('accepts a "Without Donation" claim with a proof link', async () => {
    await expect(
      db.university.create({
        data: universityData({
          withoutDonationClaim: true,
          claimProofUrl: "https://example.edu/official-notice",
        }),
      }),
    ).resolves.toBeTruthy();
  });

  it("rejects a placement percentage above 100", async () => {
    await expect(
      db.university.create({ data: universityData({ placementPercent: 120 }) }),
    ).rejects.toThrow(/universities_placement_percent_range/);
  });

  it("rejects a minimum hostel fee above the maximum", async () => {
    await expect(
      db.university.create({
        data: universityData({ hostelFeeMin: 150000, hostelFeeMax: 80000 }),
      }),
    ).rejects.toThrow(/universities_hostel_fees_valid/);
  });

  it("rejects a slug that isn't lowercase-hyphenated", async () => {
    await expect(
      db.university.create({
        data: universityData({ slug: "KIIT Bhubaneswar" }),
      }),
    ).rejects.toThrow(/universities_slug_format/);
  });

  it("rejects an archived university that is still live (ADM-09)", async () => {
    await expect(
      db.university.create({
        data: universityData({ visibility: "live", archivedAt: new Date() }),
      }),
    ).rejects.toThrow(/universities_archived_is_hidden/);
  });

  it("accepts an archived university that is hidden", async () => {
    const created = await db.university.create({
      data: universityData({ visibility: "hidden", archivedAt: new Date() }),
    });
    expect(created.archivedAt).not.toBeNull();
  });

  it("rejects a placement level outside 1 to 5", async () => {
    await expect(
      db.university.create({ data: universityData({ placementLevel: 6 }) }),
    ).rejects.toThrow(/universities_placement_level_range/);
    await expect(
      db.university.create({ data: universityData({ placementLevel: 0 }) }),
    ).rejects.toThrow(/universities_placement_level_range/);
  });

  it("rejects a PIN code that isn't 6 digits", async () => {
    await expect(
      db.university.create({ data: universityData({ pincode: "12345" }) }),
    ).rejects.toThrow(/universities_pincode_format/);
  });

  it("allows only one translation per language", async () => {
    const uni = await db.university.create({ data: universityData() });
    await db.universityTranslation.create({
      data: { universityId: uni.id, locale: "en", overviewShort: "First" },
    });
    await expect(
      db.universityTranslation.create({
        data: { universityId: uni.id, locale: "en", overviewShort: "Second" },
      }),
    ).rejects.toThrow(/Unique constraint/i);
  });

  it("removes a university's translations with it", async () => {
    const uni = await db.university.create({
      data: {
        ...universityData(),
        translations: { create: { locale: "en", overviewShort: "Text" } },
      },
    });
    await db.university.delete({ where: { id: uni.id } });
    expect(
      await db.universityTranslation.count({ where: { universityId: uni.id } }),
    ).toBe(0);
  });
});

describe("university courses", () => {
  async function courseData(overrides: Record<string, unknown> = {}) {
    const uni = await db.university.create({ data: universityData() });
    return {
      universityId: uni.id,
      courseId,
      durationYears: 4,
      totalFee: 1400000,
      ...overrides,
    };
  }

  it("rejects a minimum percentage above 100", async () => {
    await expect(
      db.universityCourse.create({
        data: await courseData({ minPercentGeneral: 101 }),
      }),
    ).rejects.toThrow(/university_courses_percent_range/);
  });

  it("rejects a negative fee", async () => {
    await expect(
      db.universityCourse.create({ data: await courseData({ totalFee: -1 }) }),
    ).rejects.toThrow(/university_courses_fees_non_negative/);
  });

  it("rejects an archived course that is still live (ADM-09)", async () => {
    await expect(
      db.universityCourse.create({
        data: await courseData({ visibility: "live", archivedAt: new Date() }),
      }),
    ).rejects.toThrow(/university_courses_archived_is_hidden/);
  });

  it("rejects a highest fee below the total fee", async () => {
    await expect(
      db.universityCourse.create({
        data: await courseData({ totalFee: 2200000, totalFeeMax: 2000000 }),
      }),
    ).rejects.toThrow(/university_courses_fee_range_valid/);
  });

  it("rejects a starting-from fee that also has a highest fee", async () => {
    await expect(
      db.universityCourse.create({
        data: await courseData({
          totalFee: 1600000,
          totalFeeMax: 1800000,
          feeIsStartingFrom: true,
        }),
      }),
    ).rejects.toThrow(/university_courses_fee_range_valid/);
  });

  it("accepts a fee range and a starting-from fee", async () => {
    await expect(
      db.universityCourse.create({
        data: await courseData({ totalFee: 2200000, totalFeeMax: 2500000 }),
      }),
    ).resolves.toBeTruthy();
    await expect(
      db.universityCourse.create({
        data: await courseData({ totalFee: 1600000, feeIsStartingFrom: true }),
      }),
    ).resolves.toBeTruthy();
  });

  it("rejects the same course twice at one university (no specialisation)", async () => {
    const data = await courseData();
    await db.universityCourse.create({ data });
    await expect(db.universityCourse.create({ data })).rejects.toThrow(
      /Unique constraint/i,
    );
  });
});

describe("admission cutoffs", () => {
  async function cutoffData(overrides: Record<string, unknown> = {}) {
    const uni = await db.university.create({ data: universityData() });
    const universityCourse = await db.universityCourse.create({
      data: {
        universityId: uni.id,
        courseId,
        durationYears: 4,
        totalFee: 1400000,
      },
    });
    const exam = await db.entranceExam.findUniqueOrThrow({
      where: { slug: "jee-main" },
    });
    return {
      universityCourseId: universityCourse.id,
      entranceExamId: exam.id,
      year: 2025,
      closingRank: 45000,
      sourceUrl: "https://josaa.nic.in/results",
      ...overrides,
    };
  }

  it("accepts a cutoff with its source", async () => {
    const created = await db.admissionCutoff.create({
      data: await cutoffData({ openingRank: 1200 }),
    });
    expect(created.category).toBe("general");
  });

  it("rejects an opening rank above the closing rank", async () => {
    await expect(
      db.admissionCutoff.create({
        data: await cutoffData({ openingRank: 50000 }),
      }),
    ).rejects.toThrow(/admission_cutoffs_ranks_valid/);
  });

  it("rejects a rank of zero and a year that cannot be real", async () => {
    await expect(
      db.admissionCutoff.create({ data: await cutoffData({ closingRank: 0 }) }),
    ).rejects.toThrow(/admission_cutoffs_ranks_valid/);
    await expect(
      db.admissionCutoff.create({ data: await cutoffData({ year: 1990 }) }),
    ).rejects.toThrow(/admission_cutoffs_ranks_valid/);
  });

  it("allows one rank per course, exam, year and category", async () => {
    const data = await cutoffData();
    await db.admissionCutoff.create({ data });
    await expect(db.admissionCutoff.create({ data })).rejects.toThrow(
      /Unique constraint/i,
    );
    await expect(
      db.admissionCutoff.create({ data: { ...data, category: "obc" } }),
    ).resolves.toBeTruthy();
  });

  it("removes a course's cutoffs with it", async () => {
    const data = await cutoffData();
    await db.admissionCutoff.create({ data });
    await db.universityCourse.delete({
      where: { id: data.universityCourseId },
    });
    expect(
      await db.admissionCutoff.count({
        where: { universityCourseId: data.universityCourseId },
      }),
    ).toBe(0);
  });
});

describe("campus groups", () => {
  it("keeps a campus when its group is deleted", async () => {
    const group = await db.universityGroup.create({
      data: { name: "Test Group", slug: `test-group-${Date.now()}` },
    });
    const uni = await db.university.create({
      data: universityData({ groupId: group.id }),
    });
    await db.universityGroup.delete({ where: { id: group.id } });
    const after = await db.university.findUniqueOrThrow({
      where: { id: uni.id },
    });
    expect(after.groupId).toBeNull();
  });
});

describe("catalogue courses", () => {
  async function categoryId() {
    const category = await db.courseCategory.findFirstOrThrow({
      select: { id: true },
    });
    return category.id;
  }

  function courseData(
    categoryId: string,
    overrides: Record<string, unknown> = {},
  ) {
    seq += 1;
    return {
      slug: `test-catalogue-course-${seq}`,
      categoryId,
      level: "ug" as const,
      ...overrides,
    };
  }

  it("rejects an archived course that is still live (ADM-09)", async () => {
    await expect(
      db.course.create({
        data: courseData(await categoryId(), {
          visibility: "live",
          archivedAt: new Date(),
        }),
      }),
    ).rejects.toThrow(/courses_archived_is_hidden/);
  });

  it("accepts an archived course that is hidden", async () => {
    const created = await db.course.create({
      data: courseData(await categoryId(), {
        visibility: "hidden",
        archivedAt: new Date(),
      }),
    });
    expect(created.archivedAt).not.toBeNull();
  });
});

describe("FAQs", () => {
  it("rejects an FAQ with no owner", async () => {
    await expect(db.faq.create({ data: {} })).rejects.toThrow(
      /faqs_exactly_one_owner/,
    );
  });

  it("rejects an FAQ with two owners", async () => {
    const uni = await db.university.create({ data: universityData() });
    await expect(
      db.faq.create({ data: { universityId: uni.id, isHomepage: true } }),
    ).rejects.toThrow(/faqs_exactly_one_owner/);
  });

  it("accepts an FAQ with exactly one owner", async () => {
    const uni = await db.university.create({ data: universityData() });
    await expect(
      db.faq.create({ data: { universityId: uni.id } }),
    ).resolves.toBeTruthy();
  });
});

describe("catalogue imports", () => {
  async function importData(overrides: Record<string, unknown> = {}) {
    const user = await db.user.create({
      data: {
        role: "content_editor",
        name: "Import Tester",
        email: `import-${Date.now()}-${Math.random()}@example.test`,
        passwordHash: "not-a-real-hash",
      },
    });
    return {
      fileName: "batch.xlsx",
      plan: {},
      issues: [],
      summary: {},
      createdById: user.id,
      ...overrides,
    };
  }

  it("rejects an import marked applied without the time it was applied", async () => {
    await expect(
      db.catalogueImport.create({
        data: await importData({ status: "applied" }),
      }),
    ).rejects.toThrow(/catalogue_imports_applied_has_time/);
  });

  it("rejects an applied time on an import that wasn't applied", async () => {
    await expect(
      db.catalogueImport.create({
        data: await importData({ appliedAt: new Date() }),
      }),
    ).rejects.toThrow(/catalogue_imports_applied_has_time/);
  });

  it("accepts an applied import with its time", async () => {
    const created = await db.catalogueImport.create({
      data: await importData({ status: "applied", appliedAt: new Date() }),
    });
    expect(created.status).toBe("applied");
  });
});

describe("reference data", () => {
  it("allows only English as the default language", async () => {
    await expect(
      db.language.create({
        data: {
          code: "ta",
          name: "Tamil",
          nativeName: "தமிழ்",
          isDefault: true,
        },
      }),
    ).rejects.toThrow(/languages_only_english_default/);
  });

  it("refuses to delete a state that still has cities", async () => {
    await expect(db.state.delete({ where: { id: stateId } })).rejects.toThrow(
      /Foreign key constraint/i,
    );
  });
});
