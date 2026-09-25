/**
 * Sample catalogue data for development and automated tests.
 * Run: npm run db:fixtures   (after npm run db:seed)
 *
 * Why this exists: the real catalogue arrives from the client through the
 * University Data Template, and the ten starter universities stay hidden until
 * the client verifies them (ADM-10). Without something live, the search page
 * and the university page have nothing to show and nothing to test.
 *
 * Every university here is **invented**, with a slug starting "test-", so no
 * real college is ever shown with fees or placement figures we made up. The
 * script refuses to run against a production database.
 */
import "dotenv/config";

import { hashPassword } from "../src/lib/auth/password";
import { createPrismaClient } from "../src/lib/db/client";
import { slugify, universitySlug } from "../src/lib/slug";

const db = createPrismaClient();

type FixtureCourse = {
  courseSlug: string;
  specialisation?: string;
  durationYears: number;
  totalFee: number;
  feePerYear?: number;
  minPercentGeneral?: number;
  requiredSubjects?: string;
  eligibilityText?: string;
  seats?: number;
  applicationFee?: number;
  examSlugs?: string[];
  isPopular?: boolean;
};

type Fixture = {
  name: string;
  shortName: string;
  type: "private" | "deemed" | "state_public";
  state: string;
  stateSlug: string;
  city: string;
  establishedYear?: number;
  websiteUrl: string;
  approvals?: string[];
  naacGrade?: "a_plus_plus" | "a_plus" | "a" | "b_plus_plus";
  nirfRank?: number;
  nirfCategory?: string;
  nirfYear?: number;
  campusAcres?: number;
  hostel?: "both" | "boys" | "girls" | "none";
  hostelFeeMin?: number;
  hostelFeeMax?: number;
  admissionStatus?: "open" | "opening_soon" | "closing_soon" | "closed";
  placementYear?: number;
  placementPercent?: number;
  highestPackageLpa?: number;
  averagePackageLpa?: number;
  topRecruiters?: string[];
  overviewShort: string;
  about?: string;
  highlights?: string[];
  facilities?: string[];
  admissionProcess?: string;
  courses: FixtureCourse[];
  scholarships?: {
    name: string;
    criteria: string;
    benefit: string;
    howToApply?: string;
  }[];
  faqs?: { question: string; answer: string }[];
  importantDates?: {
    event:
      | "application_start"
      | "application_last_date"
      | "entrance_exam"
      | "counselling"
      | "classes_start";
    date: string;
    isTentative?: boolean;
  }[];
};

const FIXTURES: Fixture[] = [
  {
    name: "Test Institute of Technology",
    shortName: "TIT",
    type: "private",
    state: "Odisha",
    stateSlug: "odisha",
    city: "Bhubaneswar",
    establishedYear: 2004,
    websiteUrl: "https://example.test/tit",
    approvals: ["AICTE", "UGC"],
    naacGrade: "a_plus",
    nirfRank: 42,
    nirfCategory: "Engineering",
    nirfYear: 2025,
    campusAcres: 120,
    hostel: "both",
    hostelFeeMin: 60000,
    hostelFeeMax: 95000,
    admissionStatus: "open",
    placementYear: 2025,
    placementPercent: 88.5,
    highestPackageLpa: 42,
    averagePackageLpa: 7.2,
    topRecruiters: ["Sample Systems", "Example Analytics", "Test Motors"],
    overviewShort:
      "An invented engineering institute used while the real catalogue is being prepared.",
    about:
      "Test Institute of Technology is sample data. It exists so the search and university pages can be developed and tested against something realistic.\n\nNothing on this page describes a real college.",
    highlights: [
      "Sample highlight: NIRF ranked in the fixture data",
      "Sample highlight: hostel for boys and girls",
    ],
    facilities: ["Library", "Sports complex", "Hostel", "Medical room"],
    admissionProcess:
      "Apply online, appear for the entrance exam, then attend counselling with your Class 12 marksheet.",
    courses: [
      {
        courseSlug: "btech-cse",
        durationYears: 4,
        totalFee: 480000,
        feePerYear: 120000,
        minPercentGeneral: 60,
        requiredSubjects: "Physics, Chemistry, Mathematics",
        eligibilityText: "Class 12 with PCM and at least 60% overall.",
        seats: 180,
        applicationFee: 1200,
        examSlugs: ["jee-main"],
        isPopular: true,
      },
      {
        courseSlug: "btech-ai-ml",
        durationYears: 4,
        totalFee: 520000,
        minPercentGeneral: 65,
        examSlugs: ["jee-main"],
        isPopular: true,
      },
      {
        courseSlug: "mba",
        durationYears: 2,
        totalFee: 260000,
        minPercentGeneral: 50,
        seats: 60,
      },
    ],
    scholarships: [
      {
        name: "Merit scholarship (sample)",
        criteria: "Class 12 score of 90% or above",
        benefit: "25% tuition fee waiver for the first year",
        howToApply: "Tick the scholarship box on the admission form.",
      },
    ],
    faqs: [
      {
        question: "Is this a real college?",
        answer:
          "No. This entry is sample data used while the real catalogue is prepared.",
      },
      {
        question: "Is a hostel available?",
        answer: "In this sample record, yes — for both boys and girls.",
      },
    ],
    importantDates: [
      { event: "application_start", date: "2026-01-15" },
      { event: "application_last_date", date: "2026-05-31" },
      { event: "entrance_exam", date: "2026-06-15", isTentative: true },
    ],
  },
  {
    name: "Test Global University",
    shortName: "TGU",
    type: "deemed",
    state: "Maharashtra",
    stateSlug: "maharashtra",
    city: "Pune",
    establishedYear: 1998,
    websiteUrl: "https://example.test/tgu",
    approvals: ["UGC"],
    naacGrade: "a_plus_plus",
    nirfRank: 15,
    nirfCategory: "University",
    nirfYear: 2025,
    hostel: "both",
    admissionStatus: "closing_soon",
    placementYear: 2025,
    placementPercent: 92,
    averagePackageLpa: 9.4,
    topRecruiters: ["Example Consulting", "Sample Bank"],
    overviewShort: "An invented multi-faculty university used for testing.",
    courses: [
      {
        courseSlug: "bba",
        durationYears: 3,
        totalFee: 270000,
        minPercentGeneral: 55,
        isPopular: true,
      },
      {
        courseSlug: "mba",
        specialisation: "Finance",
        durationYears: 2,
        totalFee: 850000,
        minPercentGeneral: 60,
        examSlugs: ["cat"],
        isPopular: true,
      },
      { courseSlug: "bca", durationYears: 3, totalFee: 195000 },
    ],
    faqs: [
      {
        question: "Is this a real university?",
        answer: "No — it is sample data for development and tests.",
      },
    ],
  },
  {
    name: "Test State College",
    shortName: "TSC",
    type: "state_public",
    state: "West Bengal",
    stateSlug: "west-bengal",
    city: "Kolkata",
    establishedYear: 1965,
    websiteUrl: "https://example.test/tsc",
    hostel: "none",
    admissionStatus: "open",
    overviewShort:
      "An invented government college with a deliberately small amount of data.",
    courses: [
      { courseSlug: "bsc", durationYears: 3, totalFee: 42000 },
      {
        courseSlug: "bcom",
        durationYears: 3,
        totalFee: 38000,
        isPopular: true,
      },
    ],
  },
  {
    // Deliberately sparse: proves a half-filled college still renders tidily.
    name: "Test Medical College",
    shortName: "TMC",
    type: "private",
    state: "Karnataka",
    stateSlug: "karnataka",
    city: "Mysuru",
    websiteUrl: "https://example.test/tmc",
    overviewShort:
      "An invented medical college with almost no details filled in.",
    courses: [
      {
        courseSlug: "mbbs",
        durationYears: 5.5,
        totalFee: 5200000,
        examSlugs: ["neet-ug"],
      },
    ],
  },
];

async function fixtures() {
  const states = await db.state.findMany({ select: { id: true, slug: true } });
  const stateIdBySlug = new Map(states.map((state) => [state.slug, state.id]));

  const courses = await db.course.findMany({
    select: { id: true, slug: true },
  });
  const courseIdBySlug = new Map(
    courses.map((course) => [course.slug, course.id]),
  );

  const exams = await db.entranceExam.findMany({
    select: { id: true, slug: true },
  });
  const examIdBySlug = new Map(exams.map((exam) => [exam.slug, exam.id]));

  for (const fixture of FIXTURES) {
    const stateId = stateIdBySlug.get(fixture.stateSlug);
    if (!stateId) throw new Error(`Unknown state: ${fixture.stateSlug}`);

    const city = await db.city.upsert({
      where: { slug: slugify(fixture.city) },
      update: {},
      create: {
        slug: slugify(fixture.city),
        stateId,
        nameI18n: { en: fixture.city },
      },
    });

    const slug = universitySlug(fixture.name, fixture.city);

    // Replaced on every run: fixtures are disposable, unlike seeded data.
    await db.university.deleteMany({ where: { slug } });

    const university = await db.university.create({
      data: {
        name: fixture.name,
        slug,
        shortName: fixture.shortName,
        type: fixture.type,
        establishedYear: fixture.establishedYear,
        stateId,
        cityId: city.id,
        websiteUrl: fixture.websiteUrl,
        approvals: fixture.approvals ?? [],
        naacGrade: fixture.naacGrade,
        nirfRank: fixture.nirfRank,
        nirfCategory: fixture.nirfCategory,
        nirfYear: fixture.nirfYear,
        campusAcres: fixture.campusAcres,
        hostel: fixture.hostel,
        hostelFeeMin: fixture.hostelFeeMin,
        hostelFeeMax: fixture.hostelFeeMax,
        admissionStatus: fixture.admissionStatus,
        placementYear: fixture.placementYear,
        placementPercent: fixture.placementPercent,
        highestPackageLpa: fixture.highestPackageLpa,
        averagePackageLpa: fixture.averagePackageLpa,
        topRecruiters: fixture.topRecruiters ?? [],
        visibility: "live",
        dataSourceUrls: ["https://example.test/sample-data"],
        lastVerifiedOn: new Date(),
        verifiedBy: "fixtures",
        adminNotes:
          "Sample data created by prisma/fixtures.ts — not a real college.",
        translations: {
          create: {
            locale: "en",
            overviewShort: fixture.overviewShort,
            about: fixture.about,
            highlights: fixture.highlights ?? [],
            facilities: fixture.facilities ?? [],
            admissionProcess: fixture.admissionProcess,
          },
        },
      },
    });

    for (const course of fixture.courses) {
      const courseId = courseIdBySlug.get(course.courseSlug);
      if (!courseId) throw new Error(`Unknown course: ${course.courseSlug}`);

      const created = await db.universityCourse.create({
        data: {
          universityId: university.id,
          courseId,
          specialisation: course.specialisation ?? "",
          durationYears: course.durationYears,
          totalFee: course.totalFee,
          feePerYear: course.feePerYear,
          minPercentGeneral: course.minPercentGeneral,
          requiredSubjects: course.requiredSubjects,
          seats: course.seats,
          applicationFee: course.applicationFee,
          isPopular: course.isPopular ?? false,
          visibility: "live",
          lastVerifiedOn: new Date(),
          translations: course.eligibilityText
            ? {
                create: {
                  locale: "en",
                  eligibilityText: course.eligibilityText,
                },
              }
            : undefined,
        },
      });

      for (const examSlug of course.examSlugs ?? []) {
        const entranceExamId = examIdBySlug.get(examSlug);
        if (!entranceExamId) continue; // an exam the catalogue doesn't list yet
        await db.universityCourseExam.create({
          data: { universityCourseId: created.id, entranceExamId },
        });
      }
    }

    for (const date of fixture.importantDates ?? []) {
      await db.importantDate.create({
        data: {
          universityId: university.id,
          event: date.event,
          date: new Date(date.date),
          isTentative: date.isTentative ?? false,
        },
      });
    }

    for (const [index, scholarship] of (fixture.scholarships ?? []).entries()) {
      await db.scholarship.create({
        data: {
          universityId: university.id,
          sortOrder: index,
          translations: {
            create: {
              locale: "en",
              name: scholarship.name,
              criteria: scholarship.criteria,
              benefit: scholarship.benefit,
              howToApply: scholarship.howToApply,
            },
          },
        },
      });
    }

    for (const [index, faq] of (fixture.faqs ?? []).entries()) {
      await db.faq.create({
        data: {
          universityId: university.id,
          sortOrder: index,
          visibility: "live",
          translations: {
            create: {
              locale: "en",
              question: faq.question,
              answer: faq.answer,
            },
          },
        },
      });
    }
  }

  // A development convenience: a database seeded before these pages existed
  // still has their menu links switched off. On a fresh seed this is already
  // correct, and in production the client decides in the admin panel.
  const built = [
    "/universities",
    "/compare",
    "/college-finder",
    "/plans",
    "/join-as-partner",
  ];
  await db.menuItem.updateMany({
    where: { url: { in: built }, isVisible: false },
    data: { isVisible: true },
  });
}

/**
 * Staff accounts for development and the browser tests.
 *
 * Fixed credentials, and only ever here: the real first account is made with
 * `npm run admin:create`, which generates a password and prints it once. This
 * script refuses to run against production, so these never reach a live site.
 */
const TEST_STAFF = [
  {
    email: "admin@example.test",
    name: "Test Admin",
    role: "admin",
    password: "test-admin-password",
  },
  {
    email: "super@example.test",
    name: "Test Super Admin",
    role: "super_admin",
    password: "test-super-password",
  },
  {
    email: "editor@example.test",
    name: "Test Editor",
    role: "content_editor",
    password: "test-editor-password",
  },
] as const;

/** A partner for the Lead Sheet tests, with their own profile and code. */
const TEST_PARTNER = {
  email: "partner@example.test",
  name: "Test Partner",
  password: "test-partner-password",
};

async function fixturePartner() {
  const passwordHash = await hashPassword(TEST_PARTNER.password);
  const user = await db.user.upsert({
    where: { email: TEST_PARTNER.email },
    update: { passwordHash, status: "active", mustChangePassword: false },
    create: {
      email: TEST_PARTNER.email,
      name: TEST_PARTNER.name,
      role: "partner",
      passwordHash,
    },
    select: { id: true },
  });
  await db.partnerProfile.upsert({
    where: { userId: user.id },
    update: { suspendedAt: null, suspendedReason: null },
    create: { userId: user.id, languages: ["en", "or"] },
  });
}

async function fixtureStaff() {
  for (const person of TEST_STAFF) {
    const passwordHash = await hashPassword(person.password);
    await db.user.upsert({
      where: { email: person.email },
      update: { passwordHash, status: "active" },
      create: {
        email: person.email,
        name: person.name,
        role: person.role,
        passwordHash,
      },
    });
  }
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Fixtures are sample data and must never run against production.",
    );
  }

  await fixtures();
  await fixtureStaff();
  await fixturePartner();

  console.log("Fixtures loaded:", {
    liveUniversities: await db.university.count({
      where: { visibility: "live" },
    }),
    liveCourses: await db.universityCourse.count({
      where: { visibility: "live" },
    }),
    staffAccounts: await db.user.count(),
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
