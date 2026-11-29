/**
 * Database seed (docs/04-database-design.md §8). Run: npm run db:seed
 *
 * Safe to re-run: every write is "create if missing" (upsert with an empty update),
 * so seeding never duplicates rows and never overwrites anything an admin edited.
 *
 * - Every environment: languages, states/UTs, course categories, courses (English),
 *   entrance exams, the 4 plans, homepage section list, header and footer menus,
 *   default site settings.
 * - Development / staging only: the 10 starter universities, always HIDDEN (ADM-10).
 *   On production they arrive through the client's University Data Template import.
 */
import "dotenv/config";

import { readFileSync } from "node:fs";
import path from "node:path";

import type {
  CourseLevel,
  PageType,
  PlanTier,
} from "../src/generated/prisma/enums";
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
  entranceExams: {
    slug: string;
    name: string;
    kind?: "national" | "state" | "university" | "merit";
  }[];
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
      update: { kind: exam.kind ?? "national" },
      create: { slug: exam.slug, name: exam.name, kind: exam.kind },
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
    // Normally already there: migration 20261130110000 adds it first below the top.
    "promo_slider",
    // Normally already there: migration 20261129100000 adds it first below the
    // top (as "brand_banner"), and 20261130100000 renames it.
    "admission_types",
    "search",
    "college_list_form",
    "popular_universities",
    "popular_courses",
    "percentage_finder",
    "compare",
    "how_it_works",
    "plans",
    "why_choose",
    "testimonials", // left out on its own until a consented testimonial is shown (TRUST-04)
    "faqs",
    "final_cta",
  ];
  for (const [index, key] of keys.entries()) {
    await db.homepageSection.upsert({
      where: { key },
      update: {},
      create: { key, sortOrder: index, isVisible: true },
    });
  }
}

/**
 * Header and footer menus (ADM-05). The client can rename, reorder, hide or
 * remove any of these in the admin panel.
 *
 * `isVisible: false` marks a link whose page is still being built: the menu
 * shows it the day the page exists and never links to a missing page in the
 * meantime.
 *
 * Labels for hi / bn / or are machine-drafted and need a native review, like
 * the fixed UI text in messages/ (messages/README.md).
 */
type SeedMenuItem = {
  url: string;
  labels: Record<string, string>;
  /** Left out for links whose page is not built yet. */
  live?: true;
};

const MENUS: Record<string, SeedMenuItem[]> = {
  header: [
    {
      url: "/",
      live: true,
      labels: { en: "Home", hi: "होम", bn: "হোম", or: "ହୋମ" },
    },
    {
      url: "/universities",
      live: true,
      labels: {
        en: "Universities",
        hi: "यूनिवर्सिटी",
        bn: "বিশ্ববিদ্যালয়",
        or: "ବିଶ୍ୱବିଦ୍ୟାଳୟ",
      },
    },
    {
      url: "/courses",
      live: true,
      labels: {
        en: "Courses",
        hi: "कोर्स",
        bn: "কোর্স",
        or: "ପାଠ୍ୟକ୍ରମ",
      },
    },
    {
      url: "/compare",
      live: true,
      labels: {
        en: "Compare",
        hi: "तुलना करें",
        bn: "তুলনা করুন",
        or: "ତୁଳନା କରନ୍ତୁ",
      },
    },
    {
      url: "/college-finder",
      live: true,
      labels: {
        en: "College Finder",
        hi: "कॉलेज फाइंडर",
        bn: "কলেজ ফাইন্ডার",
        or: "କଲେଜ ଫାଇଣ୍ଡର",
      },
    },
    {
      url: "/admission",
      live: true,
      labels: {
        en: "Admission 2026",
        hi: "एडमिशन 2026",
        bn: "ভর্তি 2026",
        or: "ନାମଲେଖା 2026",
      },
    },
    {
      url: "/plans",
      live: true,
      labels: { en: "Plans", hi: "प्लान", bn: "প্ল্যান", or: "ପ୍ଲାନ" },
    },
    {
      // Hidden until the client publishes articles: switch it on in Menus.
      url: "/blog",
      labels: { en: "Blog", hi: "ब्लॉग", bn: "ব্লগ", or: "ବ୍ଲଗ୍" },
    },
  ],
  footer_quick_links: [
    {
      url: "/universities",
      live: true,
      labels: {
        en: "Universities",
        hi: "यूनिवर्सिटी",
        bn: "বিশ্ববিদ্যালয়",
        or: "ବିଶ୍ୱବିଦ୍ୟାଳୟ",
      },
    },
    {
      url: "/courses",
      live: true,
      labels: { en: "Courses", hi: "कोर्स", bn: "কোর্স", or: "ପାଠ୍ୟକ୍ରମ" },
    },
    {
      url: "/compare",
      live: true,
      labels: {
        en: "Compare colleges",
        hi: "कॉलेज की तुलना",
        bn: "কলেজ তুলনা",
        or: "କଲେଜ ତୁଳନା",
      },
    },
    {
      url: "/college-finder",
      live: true,
      labels: {
        en: "College Finder",
        hi: "कॉलेज फाइंडर",
        bn: "কলেজ ফাইন্ডার",
        or: "କଲେଜ ଫାଇଣ୍ଡର",
      },
    },
    {
      url: "/plans",
      live: true,
      labels: { en: "Plans", hi: "प्लान", bn: "প্ল্যান", or: "ପ୍ଲାନ" },
    },
    {
      // Hidden until the client publishes articles: switch it on in Menus.
      url: "/blog",
      labels: { en: "Blog", hi: "ब्लॉग", bn: "ব্লগ", or: "ବ୍ଲଗ୍" },
    },
  ],
  footer_important: [
    {
      url: "/about",
      labels: {
        en: "About us",
        hi: "हमारे बारे में",
        bn: "আমাদের সম্পর্কে",
        or: "ଆମ ବିଷୟରେ",
      },
    },
    {
      url: "/admission",
      live: true,
      labels: {
        en: "Admission 2026",
        hi: "एडमिशन 2026",
        bn: "ভর্তি 2026",
        or: "ନାମଲେଖା 2026",
      },
    },
    {
      url: "/privacy-policy",
      labels: {
        en: "Privacy Policy",
        hi: "प्राइवेसी पॉलिसी",
        bn: "গোপনীয়তা নীতি",
        or: "ଗୋପନୀୟତା ନୀତି",
      },
    },
    {
      url: "/terms",
      labels: {
        en: "Terms & Conditions",
        hi: "नियम एवं शर्तें",
        bn: "শর্তাবলী",
        or: "ନିୟମ ଓ ସର୍ତ୍ତାବଳୀ",
      },
    },
  ],
  footer_support: [
    {
      url: "/contact",
      labels: {
        en: "Contact us",
        hi: "संपर्क करें",
        bn: "যোগাযোগ করুন",
        or: "ଯୋଗାଯୋଗ କରନ୍ତୁ",
      },
    },
    {
      url: "/refund-policy",
      labels: {
        en: "Refund & Cancellation",
        hi: "रिफंड और कैंसिलेशन",
        bn: "রিফান্ড ও বাতিলকরণ",
        or: "ରିଫଣ୍ଡ ଓ ବାତିଲ",
      },
    },
    {
      url: "/disclaimer",
      labels: {
        en: "Disclaimer",
        hi: "डिस्क्लेमर",
        bn: "দাবিত্যাগ",
        or: "ଦାବିତ୍ୟାଗ",
      },
    },
    {
      url: "/join-as-partner",
      live: true,
      labels: {
        en: "Join as Partner",
        hi: "पार्टनर बनें",
        bn: "পার্টনার হন",
        or: "ପାର୍ଟନର ହୁଅନ୍ତୁ",
      },
    },
  ],
};

async function seedMenus() {
  for (const [key, items] of Object.entries(MENUS)) {
    const menu = await db.menu.upsert({
      where: { key },
      update: {},
      create: { key },
    });

    // Menu items have no natural key, so they are only ever created once.
    // A menu the client has already arranged is never rewritten by a re-seed.
    const alreadySeeded = await db.menuItem.count({
      where: { menuId: menu.id },
    });
    if (alreadySeeded > 0) continue;

    for (const [index, item] of items.entries()) {
      await db.menuItem.create({
        data: {
          menuId: menu.id,
          url: item.url,
          sortOrder: index,
          isVisible: item.live ?? false,
          translations: {
            create: Object.entries(item.labels).map(([locale, label]) => ({
              locale,
              label,
            })),
          },
        },
      });
    }
  }
}

/**
 * The consent wording shown under every lead form (DPDP Act 2023).
 *
 * Each lead stores which exact text the student agreed to, so texts are
 * versioned and never edited in place: changing the wording means adding
 * version 2 and marking version 1 as no longer current. Version 1 is created
 * once and then left alone.
 *
 * The client's legal review may replace this wording before launch
 * (docs/02 §5); doing so is a new version, not an edit.
 */
const LEAD_FORM_CONSENT: Record<string, string> = {
  en: "I agree that College Suggester and its counsellors may contact me by phone, SMS, WhatsApp and email about college admissions, and may store the details I have entered. I can ask for my details to be deleted at any time.",
  hi: "मैं सहमत हूं कि College Suggester और उसके काउंसलर मुझसे कॉलेज एडमिशन के बारे में फोन, SMS, WhatsApp और ईमेल पर संपर्क कर सकते हैं, और मेरे द्वारा दी गई जानकारी सुरक्षित रख सकते हैं। मैं कभी भी अपनी जानकारी हटाने के लिए कह सकता/सकती हूं।",
  bn: "আমি সম্মত যে College Suggester এবং তাদের কাউন্সেলররা কলেজ ভর্তি সংক্রান্ত বিষয়ে আমার সঙ্গে ফোন, SMS, WhatsApp ও ইমেলে যোগাযোগ করতে পারেন এবং আমার দেওয়া তথ্য সংরক্ষণ করতে পারেন। আমি যেকোনো সময় আমার তথ্য মুছে ফেলার অনুরোধ করতে পারি।",
  or: "ମୁଁ ସହମତ ଯେ College Suggester ଏବଂ ସେମାନଙ୍କ କାଉନସେଲରମାନେ କଲେଜ ନାମଲେଖା ସମ୍ବନ୍ଧରେ ମୋ ସହ ଫୋନ, SMS, WhatsApp ଓ ଇମେଲ ମାଧ୍ୟମରେ ଯୋଗାଯୋଗ କରିପାରିବେ ଏବଂ ମୁଁ ଦେଇଥିବା ସୂଚନା ସଂରକ୍ଷଣ କରିପାରିବେ। ମୁଁ ଯେକୌଣସି ସମୟରେ ମୋ ସୂଚନା ହଟାଇବାକୁ କହିପାରିବି।",
};

/**
 * The pages the client writes themselves (docs/03 pages 23–26).
 *
 * Created **hidden and empty on purpose**: legal text is the client's to
 * write, and inventing refund terms or a privacy policy on their behalf would
 * be worse than having none. Each row is a place for the client to write in,
 * and the page goes live — along with its footer link — the day they do.
 *
 * Razorpay's KYC needs Terms, Privacy, Refund and Contact published, so these
 * are the four to chase first (docs/02 R8).
 */
const CONTENT_PAGES: { slug: string; type: PageType; title: string }[] = [
  { slug: "about", type: "about", title: "About us" },
  { slug: "contact", type: "contact", title: "Contact us" },
  { slug: "privacy-policy", type: "legal", title: "Privacy Policy" },
  { slug: "terms", type: "legal", title: "Terms & Conditions" },
  {
    slug: "refund-policy",
    type: "legal",
    title: "Refund & Cancellation Policy",
  },
  { slug: "disclaimer", type: "legal", title: "Disclaimer" },
];

async function seedContentPages() {
  for (const page of CONTENT_PAGES) {
    await db.page.upsert({
      where: { slug: page.slug },
      update: {},
      create: {
        slug: page.slug,
        type: page.type,
        visibility: "hidden",
        translations: { create: { locale: "en", title: page.title } },
      },
    });
  }
}

/** The wording shown under the "Join as Partner" form (PRT-02). */
const PARTNER_APPLICATION_CONSENT: Record<string, string> = {
  en: "I agree that College Suggester may keep the details in this application, contact me about it by phone, email or WhatsApp, and check the documents I provide. I can ask for my application to be withdrawn and my details deleted at any time.",
  hi: "मैं सहमत हूं कि College Suggester इस आवेदन की जानकारी सुरक्षित रख सकता है, इस बारे में मुझसे फोन, ईमेल या WhatsApp पर संपर्क कर सकता है, और मेरे दिए दस्तावेज़ों की जांच कर सकता है। मैं कभी भी अपना आवेदन वापस लेने और जानकारी हटाने के लिए कह सकता/सकती हूं।",
  bn: "আমি সম্মত যে College Suggester এই আবেদনের তথ্য সংরক্ষণ করতে পারে, এ বিষয়ে আমার সঙ্গে ফোন, ইমেল বা WhatsApp-এ যোগাযোগ করতে পারে এবং আমার দেওয়া নথি যাচাই করতে পারে। আমি যেকোনো সময় আবেদন প্রত্যাহার ও তথ্য মুছে ফেলার অনুরোধ করতে পারি।",
  or: "ମୁଁ ସହମତ ଯେ College Suggester ଏହି ଆବେଦନର ସୂଚନା ସଂରକ୍ଷଣ କରିପାରିବ, ଏ ବିଷୟରେ ମୋ ସହ ଫୋନ, ଇମେଲ କିମ୍ବା WhatsApp ମାଧ୍ୟମରେ ଯୋଗାଯୋଗ କରିପାରିବ ଏବଂ ମୁଁ ଦେଇଥିବା ଦଲିଲ ଯାଞ୍ଚ କରିପାରିବ। ମୁଁ ଯେକୌଣସି ସମୟରେ ଆବେଦନ ପ୍ରତ୍ୟାହାର ଓ ସୂଚନା ହଟାଇବାକୁ କହିପାରିବି।",
};

/**
 * What a partner confirms when adding a student they found themselves
 * (PRT-15). The Partner Panel is in English, so this is English only for now.
 */
const PARTNER_ADDED_STUDENT_CONSENT: Record<string, string> = {
  en: "I confirm that this student (or their parent) has agreed to be contacted by College Suggester and its counsellors about college admissions, and to College Suggester keeping these details. They can ask for their details to be deleted at any time.",
};

/** An admin confirms the student agreed when adding or importing a lead. */
const ADMIN_IMPORT_CONSENT: Record<string, string> = {
  en: "I confirm that this student (or their parent) has agreed to be contacted by College Suggester and its counsellors about college admissions, and to College Suggester keeping these details. They can ask for their details to be deleted at any time.",
};

async function seedConsentTexts() {
  const byPurpose = [
    ["lead_form", LEAD_FORM_CONSENT],
    ["partner_application", PARTNER_APPLICATION_CONSENT],
    ["partner_added_student", PARTNER_ADDED_STUDENT_CONSENT],
    ["admin_import", ADMIN_IMPORT_CONSENT],
  ] as const;

  for (const [purpose, texts] of byPurpose) {
    for (const [locale, text] of Object.entries(texts)) {
      await db.consentText.upsert({
        where: { purpose_locale_version: { purpose, locale, version: 1 } },
        update: {},
        create: { purpose, locale, version: 1, text },
      });
    }
  }
}

async function seedSiteSettings() {
  const settings: Record<string, unknown> = {
    // Waiting for the client (open question): shown only once filled in.
    contact: { phone: null, whatsapp: null, email: null, address: null },
    // Homepage numbers stay hidden until the client provides real figures (TRUST-04).
    homepage_stats: [],
    admission_year: 2026,
    // The official number of JEE Main candidates: empty until the client
    // enters it (the "my JEE percentile" box stays hidden without it).
    jee_main_candidates: { candidates: null, year: null, sourceUrl: null },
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
  await seedMenus();
  await seedContentPages();
  await seedConsentTexts();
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
    menus: await db.menu.count(),
    menuItems: await db.menuItem.count(),
    contentPages: await db.page.count(),
    consentTexts: await db.consentText.count(),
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
