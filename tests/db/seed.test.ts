import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { afterAll, describe, expect, it } from "vitest";

import { createPrismaClient } from "@/lib/db/client";

import { testDatabaseUrl } from "./test-database";

const catalogue = JSON.parse(readFileSync("data/catalogue.json", "utf8")) as {
  statesAndUts: unknown[];
  courseCategories: unknown[];
  courses: unknown[];
  entranceExams: unknown[];
};
const starters = JSON.parse(
  readFileSync("data/starter-universities.json", "utf8"),
) as { universities: unknown[] };

const url = testDatabaseUrl();
const db = createPrismaClient(url);

afterAll(() => db.$disconnect());

async function counts() {
  return {
    languages: await db.language.count(),
    states: await db.state.count(),
    courseCategories: await db.courseCategory.count(),
    courses: await db.course.count(),
    courseTranslations: await db.courseTranslation.count(),
    entranceExams: await db.entranceExam.count(),
    plans: await db.plan.count(),
    homepageSections: await db.homepageSection.count(),
    menus: await db.menu.count(),
    menuItems: await db.menuItem.count(),
    menuItemTranslations: await db.menuItemTranslation.count(),
    starterUniversities: await db.university.count({
      where: { slug: { not: { startsWith: "test-" } } },
    }),
  };
}

describe("seed", () => {
  it("loads every master list completely (from data/*.json)", async () => {
    expect(await counts()).toEqual({
      languages: 4,
      states: catalogue.statesAndUts.length,
      courseCategories: catalogue.courseCategories.length,
      courses: catalogue.courses.length,
      courseTranslations: catalogue.courses.length, // English name for every course
      entranceExams: catalogue.entranceExams.length,
      plans: 4,
      homepageSections: 13,
      menus: 4, // header + three footer columns
      menuItems: 20,
      menuItemTranslations: 20 * 4, // every label in all four languages
      starterUniversities: starters.universities.length,
    });
  });

  it("is safe to run again: nothing is duplicated", async () => {
    const before = await counts();
    execSync("npx tsx prisma/seed.ts", {
      env: { ...process.env, DATABASE_URL: url, NODE_ENV: "test" },
      stdio: "ignore",
    });
    expect(await counts()).toEqual(before);
  });

  it("keeps every starter university hidden and unverified (ADM-10)", async () => {
    const starterRows = await db.university.findMany({
      where: { slug: { not: { startsWith: "test-" } } },
    });
    for (const university of starterRows) {
      expect(university.visibility).toBe("hidden");
      expect(university.lastVerifiedOn).toBeNull();
      expect(university.dataSourceUrls.length).toBeGreaterThan(0);
    }
  });

  it("stores the client's plan prices in paise", async () => {
    const plans = await db.plan.findMany({ orderBy: { sortOrder: "asc" } });
    expect(plans.map((p) => [p.tier, p.pricePaise])).toEqual([
      ["basic", 100000],
      ["standard", 500000],
      ["premium", 1000000],
      ["complete", 1500000],
    ]);
    expect(
      plans.filter((p) => p.includesDedicatedMentor).map((p) => p.tier),
    ).toEqual(["premium", "complete"]);
  });

  it("makes English the only default language", async () => {
    const defaults = await db.language.findMany({ where: { isDefault: true } });
    expect(defaults.map((l) => l.code)).toEqual(["en"]);
  });
});
