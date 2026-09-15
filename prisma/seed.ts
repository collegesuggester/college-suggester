/**
 * Database seed (docs/04-database-design.md §8). Run: npm run db:seed
 *
 * Safe to re-run: every write is "create if missing" (upsert with an empty update),
 * so seeding never duplicates rows and never overwrites anything an admin edited.
 *
 * - Every environment: languages, states/UTs, course categories, courses (English),
 *   entrance exams, the 4 plans, homepage section list, default site settings.
 * - Development / staging only: the 10 starter universities, always HIDDEN (ADM-10).
 *   On production they arrive through the client's University Data Template import.
 */
import "dotenv/config";

import { readFileSync } from "node:fs";
import path from "node:path";

import type { CourseLevel, PlanTier } from "../src/generated/prisma/enums";
import { universityTypeFromLabel } from "../src/lib/catalogue/university-type";
import { createPrismaClient } from "../src/lib/db/client";
import { slugify, universitySlug } from "../src/lib/slug";
import { languageNames } from "../src/i18n/languages";

type Catalogue = {
  statesAndUts: { slug: string; name: string }[];
  courseCategories: { slug: string; name: string }[];
  courses: {
    slug: string;
    name: string;
    category: string;
    level: CourseLevel;
    typicalDurationYears: number;
  }[];
  entranceExams: { slug: string; name: string }[];
};

type StarterUniversity = {
  name: string;
  shortName: string;
  type: string;
  state: string;
  city: string;
  website: string;
  overview: string;
  showOnHomepage: boolean;
  extraNote?: string;
};

function readJson<T>(file: string): T {
  return JSON.parse(
    readFileSync(path.resolve(process.cwd(), "data", file), "utf8"),
  ) as T;
}

const catalogue = readJson<Catalogue>("catalogue.json");
const starters = readJson<{ universities: StarterUniversity[] }>(
  "starter-universities.json",
).universities;

const db = createPrismaClient();

// ------------------------------------------------------------ all environments

async function seedLanguages() {
  const rows = [
    { code: "en", name: "English" },
    { code: "hi", name: "Hindi" },
    { code: "bn", name: "Bengali" },
    { code: "or", name: "Odia" },
  ] as const;

  for (const [index, row] of rows.entries()) {
    await db.language.upsert({
      where: { code: row.code },
      update: {},
      create: {
        code: row.code,
        name: row.name,
        nativeName: languageNames[row.code],
        isDefault: row.code === "en",
        sortOrder: index,
      },
    });
  }
}

async function seedStates() {
  for (const state of catalogue.statesAndUts) {
    await db.state.upsert({
      where: { slug: state.slug },
      update: {},
      create: { slug: state.slug, nameI18n: { en: state.name } },
    });
  }
}

async function seedCourseCategoriesAndCourses() {
  const categoryIds = new Map<string, string>();
  for (const [index, category] of catalogue.courseCategories.entries()) {
    const row = await db.courseCategory.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        slug: category.slug,
        nameI18n: { en: category.name },
        sortOrder: index,
      },
    });
    categoryIds.set(category.slug, row.id);
  }

  for (const [index, course] of catalogue.courses.entries()) {
    const categoryId = categoryIds.get(course.category);
    if (!categoryId) {
      throw new Error(
        `Course ${course.slug}: unknown category ${course.category}`,
      );
    }
    await db.course.upsert({
      where: { slug: course.slug },
      update: {},
      create: {
        slug: course.slug,
        categoryId,
        level: course.level,
        typicalDurationYears: course.typicalDurationYears,
        sortOrder: index,
        translations: { create: { locale: "en", name: course.name } },
      },
    });
  }
}

async function seedEntranceExams() {
  for (const exam of catalogue.entranceExams) {
    await db.entranceExam.upsert({
      where: { slug: exam.slug },
      update: {},
      create: { slug: exam.slug, name: exam.name },
    });
  }
}

/** The client's four plans (docs/01 §2.7), exactly as written by the client. */
async function seedPlans() {
  const plans: {
    tier: PlanTier;
    name: string;
    rupees: number;
    mentor: boolean;
    popular: boolean;
    features: string[];
  }[] = [
    {
      tier: "basic",
      name: "Basic",
      rupees: 1000,
      mentor: false,
      popular: false,
      features: [
        "College Selection Guidance",
        "Basic Counselling",
        "College Shortlisting",
        "Admission Process Guidance",
      ],
    },
    {
      tier: "standard",
      name: "Standard",
      rupees: 5000,
      mentor: false,
      popular: true,
      features: [
        "Everything in Basic",
        "Application/Form Assistance",
        "Document Guidance",
        "Personalized Counselling",
        "Multiple College Options",
        "Regular Follow-up",
      ],
    },
    {
      tier: "premium",
      name: "Premium",
      rupees: 10000,
      mentor: true,
      popular: false,
      features: [
        "Everything in Standard",
        "Dedicated Mentor",
        "Form Filling Assistance",
        "Application Tracking",
        "Admission Guidance",
        "Parent Counselling",
        "Personal Support",
      ],
    },
    {
      tier: "complete",
      name: "Complete Admission Support",
      rupees: 15000,
      mentor: true,
      popular: false,
      features: [
        "Complete Counselling",
        "College Shortlisting",
        "Form Filling",
        "Document Support",
        "Dedicated Mentor",
        "Application Tracking",
        "Admission Process Support",
        "Regular Student/Parent Updates",
        "Admission assistance till completion",
      ],
    },
  ];

  for (const [index, plan] of plans.entries()) {
    await db.plan.upsert({
      where: { tier: plan.tier },
      update: {},
      create: {
        slug: plan.tier,
        tier: plan.tier,
        pricePaise: plan.rupees * 100,
        includesDedicatedMentor: plan.mentor,
        isMostPopular: plan.popular,
        sortOrder: index,
        visibility: "live",
        translations: {
          create: { locale: "en", name: plan.name, features: plan.features },
        },
      },
    });
  }
}

/** Homepage order from the client's flow (docs/01 §2.2). Text is added with the homepage build. */
async function seedHomepageSections() {
  const keys = [
    "hero",
    "search",
    "college_list_form",
    "popular_universities",
    "popular_courses",
    "percentage_finder",
    "compare",
    "how_it_works",
    "plans",
    "why_choose",
    "testimonials", // hidden until real, consented testimonials exist (TRUST-04)
    "faqs",
    "final_cta",
  ];
  for (const [index, key] of keys.entries()) {
    await db.homepageSection.upsert({
      where: { key },
      update: {},
      create: { key, sortOrder: index, isVisible: key !== "testimonials" },
    });
  }
}

async function seedSiteSettings() {
  const settings: Record<string, unknown> = {
    // Waiting for the client (open question): shown only once filled in.
    contact: { phone: null, whatsapp: null, email: null, address: null },
    // Homepage numbers stay hidden until the client provides real figures (TRUST-04).
    homepage_stats: [],
    admission_year: 2026,
    // docs/04 §5 (decided 2026-09-11)
    percentage_finder: { goodMarginPercent: 5, budgetOverrunPercent: 20 },
    tracking: { gtmId: null },
  };
  for (const [key, value] of Object.entries(settings)) {
    await db.siteSetting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as object },
    });
  }
}

// ------------------------------------------------------------ development / staging only

const STARTER_NOTE =
  "Pre-filled by the website team with name, type, location and website only. " +
  "Please verify, fill the remaining details and courses, then set 'Show on website?' = Yes - Live.";

async function seedStarterUniversities() {
  const states = await db.state.findMany({ select: { id: true, slug: true } });
  const stateIdBySlug = new Map(states.map((s) => [s.slug, s.id]));

  for (const [index, u] of starters.entries()) {
    const stateId = stateIdBySlug.get(slugify(u.state));
    if (!stateId) throw new Error(`${u.name}: unknown state ${u.state}`);

    const city = await db.city.upsert({
      where: { slug: slugify(u.city) },
      update: {},
      create: { slug: slugify(u.city), stateId, nameI18n: { en: u.city } },
    });

    await db.university.upsert({
      where: { slug: universitySlug(u.shortName, u.city) },
      update: {},
      create: {
        name: u.name,
        slug: universitySlug(u.shortName, u.city),
        shortName: u.shortName,
        type: universityTypeFromLabel(u.type),
        stateId,
        cityId: city.id,
        websiteUrl: u.website,
        dataSourceUrls: [u.website],
        showOnHomepage: u.showOnHomepage,
        homepageSort: index,
        visibility: "hidden", // never shown to students until verified (ADM-10)
        adminNotes: u.extraNote
          ? `${STARTER_NOTE} ${u.extraNote}`
          : STARTER_NOTE,
        translations: { create: { locale: "en", overviewShort: u.overview } },
      },
    });
  }
}

// ------------------------------------------------------------ run

async function main() {
  const isProduction = process.env.NODE_ENV === "production";

  await seedLanguages();
  await seedStates();
  await seedCourseCategoriesAndCourses();
  await seedEntranceExams();
  await seedPlans();
  await seedHomepageSections();
  await seedSiteSettings();
  if (!isProduction) {
    await seedStarterUniversities();
  }

  const counts = {
    languages: await db.language.count(),
    states: await db.state.count(),
    courseCategories: await db.courseCategory.count(),
    courses: await db.course.count(),
    entranceExams: await db.entranceExam.count(),
    plans: await db.plan.count(),
    homepageSections: await db.homepageSection.count(),
    siteSettings: await db.siteSetting.count(),
    cities: await db.city.count(),
    universities: await db.university.count(),
    liveUniversities: await db.university.count({
      where: { visibility: "live" },
    }),
  };
  console.log(
    `Seed complete${isProduction ? " (production: no starter data)" : ""}:`,
    counts,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
