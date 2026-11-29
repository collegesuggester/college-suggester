import "server-only";

import { cache } from "react";

import type { Prisma } from "@/generated/prisma/client";
import { getJeeMainCandidates } from "@/lib/content/site-settings";
import { db } from "@/lib/db";
import { readVariants, type StoredVariants } from "@/lib/media/image-rules";
import { slugify } from "@/lib/slug";

import { searchBudgetRange } from "./fee-bands";
import { formatLocation, localizedName, universityInitials } from "./format";
import {
  type AdmissionStatusFilter,
  type UniversityFilters,
  type UniversityTypeFilter,
  toDbValue,
  toUrlValue,
} from "./university-filters";
import {
  bestChance,
  type Chance,
  type CutoffCategory,
  type CutoffRow,
  percentileToRank,
} from "./cutoffs";
import { REGION_RULES } from "./regions";
import { MARKS_BAND_UPPER } from "./university-filters";
import { suitableFor, type SuitableTag } from "./suitable-for";
import { paginate, type Page, sortUniversities } from "./university-list";

/** The hostel values the database stores, as the page shows them. */
export type HostelKind = "both" | "boys" | "girls" | "none";

/** Enum values as they appear in message keys (dashes, not underscores). */
export type NaacGradeKey =
  | "a-plus-plus"
  | "a-plus"
  | "a"
  | "b-plus-plus"
  | "b-plus"
  | "b"
  | "c"
  | "not-accredited";

export type DateEventKey =
  | "application-start"
  | "application-last-date"
  | "entrance-exam"
  | "result"
  | "counselling"
  | "fee-last-date"
  | "classes-start"
  | "other";

/**
 * Reading the university catalogue (SRCH-01…06, UNI-01…02).
 *
 * Only `live` rows are ever returned: a university the client is still filling
 * in is invisible to visitors, and so is a course row they haven't published
 * (ADM-10).
 *
 * The catalogue is about 100 colleges, so a search loads the matching rows and
 * finishes the work — cheapest fee, ordering, paging — in memory. That keeps
 * one readable query instead of hand-written SQL, and the cap below stops it
 * growing quietly. Past a few thousand colleges this moves into the database
 * (docs/02 §7.2 names Meilisearch for that day).
 */
const MAX_MATCHES = 500;

/** Prisma Decimal columns come back as objects; cards want plain numbers. */
function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export type UniversityCard = {
  slug: string;
  name: string;
  shortName: string | null;
  type: UniversityTypeFilter;
  location: string;
  city: string;
  state: string;
  overviewShort: string | null;
  popularCourses: string[];
  feeMin: number | null;
  feeMax: number | null;
  /** True when a course is priced "from" a figure with no stated top (₹16 L+). */
  feeOpenEnded: boolean;
  minPercent: number | null;
  admissionStatus: AdmissionStatusFilter | null;
  /** The exams its live courses admit through, by name ("KIITEE", "JEE Main"). */
  admissionExams: string[];
  /** How likely the visitor's JEE rank is to be enough; null without a rank or a cutoff. */
  jeeChance: Chance | null;
  /** What the "Suitable for" line is worked out from. */
  suitableFor: SuitableTag[];
  /** The team's 1–5 star placement rating; null when not rated. */
  placementLevel: number | null;
  placementPercent: number | null;
  averagePackageLpa: number | null;
  hostel: HostelKind | null;
  nirfRank: number | null;
  /** Shown in a white square on the card; null until one is uploaded. */
  logo: StoredVariants | null;
  /** The first photo, 16:9 on the card. */
  cover: { variants: StoredVariants; alt: string } | null;
};

const cutoffSelect = {
  year: true,
  category: true,
  openingRank: true,
  closingRank: true,
  entranceExam: { select: { slug: true, name: true } },
} as const;

type CutoffRecord = {
  year: number;
  category: CutoffCategory;
  openingRank: number | null;
  closingRank: number;
  entranceExam: { slug: string; name: string };
};

function toCutoffRow(record: CutoffRecord): CutoffRow {
  return {
    examSlug: record.entranceExam.slug,
    examName: record.entranceExam.name,
    year: record.year,
    category: record.category,
    openingRank: record.openingRank,
    closingRank: record.closingRank,
  };
}

/** Live universities, with just enough of each course row to build a card. */
const cardSelect = {
  slug: true,
  name: true,
  shortName: true,
  type: true,
  nirfRank: true,
  hostel: true,
  admissionStatus: true,
  placementPercent: true,
  placementLevel: true,
  averagePackageLpa: true,
  city: { select: { nameI18n: true } },
  state: { select: { nameI18n: true } },
  logo: { select: { variants: true } },
  images: {
    orderBy: [{ sortOrder: "asc" as const }, { mediaId: "asc" as const }],
    take: 1,
    select: { media: { select: { variants: true, altI18n: true } } },
  },
  translations: { select: { locale: true, overviewShort: true } },
  courses: {
    where: { visibility: "live" as const },
    select: {
      totalFee: true,
      totalFeeMax: true,
      feeIsStartingFrom: true,
      minPercentGeneral: true,
      isPopular: true,
      exams: {
        select: {
          entranceExam: { select: { slug: true, kind: true, name: true } },
        },
      },
      cutoffs: { select: cutoffSelect },
      course: {
        select: {
          slug: true,
          translations: { select: { locale: true, name: true } },
        },
      },
    },
  },
} satisfies Prisma.UniversitySelect;

type UniversityRow = Prisma.UniversityGetPayload<{ select: typeof cardSelect }>;

/** The visitor's language, falling back to English (I18N-06). */
export function pickTranslation<T extends { locale: string }>(
  translations: T[],
  locale: string,
): T | undefined {
  return (
    translations.find((row) => row.locale === locale) ??
    translations.find((row) => row.locale === "en")
  );
}

function toCard(
  row: UniversityRow,
  locale: string,
  jeeRank: number | null,
): UniversityCard {
  const fees = row.courses
    .map((course) => course.totalFee)
    .filter((fee): fee is number => typeof fee === "number");

  // The dearest a course can cost is its stated top, or its only figure.
  const tops = row.courses.map(
    (course) => course.totalFeeMax ?? course.totalFee,
  );

  const percents = row.courses
    .map((course) => num(course.minPercentGeneral))
    .filter((percent): percent is number => percent !== null);

  // Courses the client marked popular; otherwise just the first few offered.
  const popular = row.courses.filter((course) => course.isPopular);
  const shown = (popular.length > 0 ? popular : row.courses).slice(0, 3);

  const city = localizedName(row.city.nameI18n, locale);
  const state = localizedName(row.state.nameI18n, locale);

  return {
    slug: row.slug,
    name: row.name,
    shortName: row.shortName,
    type: toUrlValue(row.type) as UniversityTypeFilter,
    city,
    state,
    location: formatLocation(city, state),
    overviewShort:
      pickTranslation(row.translations, locale)?.overviewShort ?? null,
    popularCourses: shown
      .map(
        (course) =>
          pickTranslation(course.course.translations, locale)?.name ?? "",
      )
      .filter(Boolean),
    feeMin: fees.length > 0 ? Math.min(...fees) : null,
    feeMax: tops.length > 0 ? Math.max(...tops) : null,
    feeOpenEnded: row.courses.some((course) => course.feeIsStartingFrom),
    minPercent: percents.length > 0 ? Math.min(...percents) : null,
    admissionStatus: row.admissionStatus
      ? (toUrlValue(row.admissionStatus) as AdmissionStatusFilter)
      : null,
    jeeChance:
      jeeRank === null
        ? null
        : bestChance(
            jeeRank,
            row.courses.map((course) => ({
              cutoffs: course.cutoffs.map(toCutoffRow),
            })),
          ),
    admissionExams: [
      ...new Set(
        row.courses.flatMap((course) =>
          course.exams.map((link) => link.entranceExam.name),
        ),
      ),
    ],
    suitableFor: suitableFor({
      minPercent: percents.length > 0 ? Math.min(...percents) : null,
      exams: row.courses.flatMap((course) =>
        course.exams.map((link) => link.entranceExam),
      ),
    }),
    placementLevel: row.placementLevel,
    placementPercent: num(row.placementPercent),
    averagePackageLpa: num(row.averagePackageLpa),
    hostel: row.hostel,
    nirfRank: row.nirfRank,
    logo: row.logo ? readVariants(row.logo.variants) : null,
    cover: row.images[0]
      ? {
          variants: readVariants(row.images[0].media.variants),
          alt: localizedName(row.images[0].media.altI18n, locale),
        }
      : null,
  };
}

const RANK_BAND_LIMITS: Record<string, number | null> = {
  "top-100": 100,
  "top-200": 200,
  ranked: null, // any NIRF rank at all
};

/** Turns the URL's filters into one Prisma query. */
function whereFrom(filters: UniversityFilters): Prisma.UniversityWhereInput {
  const where: Prisma.UniversityWhereInput = { visibility: "live" };
  const and: Prisma.UniversityWhereInput[] = [];

  if (filters.state) where.state = { slug: filters.state };
  if (filters.city) where.city = { slug: filters.city };
  if (filters.type) {
    where.type = toDbValue(filters.type) as Prisma.UniversityWhereInput["type"];
  }

  if (filters.status) {
    where.admissionStatus = toDbValue(
      filters.status,
    ) as Prisma.UniversityWhereInput["admissionStatus"];
  }

  if (filters.placement) {
    where.placementPercent = { gte: Number(filters.placement) };
  }

  if (filters.rank) {
    const limit = RANK_BAND_LIMITS[filters.rank];
    where.nirfRank = limit === null ? { not: null } : { lte: limit };
  }

  // "No hostel" means we know there is none — an unknown is never guessed either way.
  if (filters.hostel === "yes")
    where.hostel = { in: ["both", "boys", "girls"] };
  if (filters.hostel === "no") where.hostel = "none";

  if (filters.course) {
    and.push({
      courses: {
        some: { visibility: "live", course: { slug: filters.course } },
      },
    });
  }

  if (filters.fee) {
    const { min, max } = searchBudgetRange(filters.fee);
    and.push({
      courses: {
        some: {
          visibility: "live",
          // The course's fees, a range or a single figure, overlap the band.
          ...(max === null ? {} : { totalFee: { lt: max } }),
          ...(min === null
            ? {}
            : {
                OR: [
                  { feeIsStartingFrom: true },
                  { totalFeeMax: { gte: min } },
                  { totalFeeMax: null, totalFee: { gte: min } },
                ],
              }),
        },
      },
    });
  }

  if (filters.region) {
    const rule = REGION_RULES[filters.region];
    and.push({
      OR: [
        { state: { slug: { in: rule.stateSlugs } } },
        { city: { slug: { in: rule.citySlugs } } },
      ],
    });
  }

  if (filters.route) {
    const exam: Prisma.EntranceExamWhereInput =
      filters.route === "jee-main"
        ? { slug: "jee-main" }
        : filters.route === "university-exam"
          ? { kind: "university" }
          : filters.route === "merit"
            ? { kind: "merit" }
            : { kind: "state" }; // counselling: state exams and their counselling
    and.push({
      courses: {
        some: { visibility: "live", exams: { some: { entranceExam: exam } } },
      },
    });
  }

  // "JEE percentile" as a band. Without cutoffs for every college, a band can
  // only say which colleges are worth a look: those that take JEE Main, or, for
  // a student who did not qualify, those with another way in. Exact ranks and
  // percentiles (with published cutoffs) are handled after the query.
  if (filters.jee) {
    const exam: Prisma.EntranceExamWhereInput =
      filters.jee === "not-qualified"
        ? { slug: { not: "jee-main" } }
        : { slug: "jee-main" };
    and.push({
      courses: {
        some: { visibility: "live", exams: { some: { entranceExam: exam } } },
      },
    });
  }

  // "My 12th %": a course with no stated minimum is never matched (no
  // guessing). A band stands for the top of the band, i.e. "may be eligible".
  const marks =
    filters.marks ??
    (filters.marksBand ? MARKS_BAND_UPPER[filters.marksBand] : null);
  if (marks !== null) {
    and.push({
      courses: {
        some: {
          visibility: "live",
          minPercentGeneral: { not: null, lte: marks },
        },
      },
    });
  }

  if (filters.q) {
    const text = filters.q;
    const asSlug = slugify(text);
    const matches: Prisma.UniversityWhereInput[] = [
      { name: { contains: text, mode: "insensitive" } },
      { shortName: { contains: text, mode: "insensitive" } },
      {
        courses: {
          some: {
            visibility: "live",
            course: {
              translations: {
                some: { name: { contains: text, mode: "insensitive" } },
              },
            },
          },
        },
      },
    ];
    // Place names are searched through their slug, which is language-independent.
    if (asSlug) {
      matches.push(
        { city: { slug: { contains: asSlug } } },
        { state: { slug: { contains: asSlug } } },
      );
    }
    and.push({ OR: matches });
  }

  if (and.length > 0) where.AND = and;
  return where;
}

/** One page of search results, already sorted (SRCH-01…06). */
export const searchUniversities = cache(
  async (
    filters: UniversityFilters,
    locale: string,
  ): Promise<Page<UniversityCard>> => {
    const rows = await db.university.findMany({
      where: whereFrom(filters),
      select: cardSelect,
      take: MAX_MATCHES,
    });

    // A rank, or a percentile turned into one with the official candidate count.
    const rank =
      filters.jeeRank ??
      (filters.jeePercentile === null
        ? null
        : percentileToRank(
            filters.jeePercentile,
            await getJeeMainCandidates(),
          ));

    let cards = rows.map((row) => toCard(row, locale, rank));
    // With a rank, only colleges that publish a cutoff it can be measured against.
    if (rank !== null) cards = cards.filter((card) => card.jeeChance !== null);
    return paginate(sortUniversities(cards, filters.sort), filters.page);
  },
);

/** The colleges the client picked for the homepage, in their order. */
export const getHomepageUniversities = cache(
  async (locale: string): Promise<UniversityCard[]> => {
    const rows = await db.university.findMany({
      where: { visibility: "live", showOnHomepage: true },
      orderBy: [{ homepageSort: "asc" }, { name: "asc" }],
      take: 6,
      select: cardSelect,
    });
    return rows.map((row) => toCard(row, locale, null));
  },
);

/** How many colleges students can see right now (the homepage's hero badge). */
export const countLiveUniversities = cache(async (): Promise<number> =>
  db.university.count({ where: { visibility: "live", archivedAt: null } }),
);

export type StripUniversity = {
  slug: string;
  /** The short name where there is one ("BITS Pilani"), else the full name. */
  name: string;
  fullName: string;
  initials: string;
  location: string;
};

/**
 * Every live college, for the homepage's moving strip: name and place only,
 * no figures. The client's homepage order first, then A to Z.
 */
export const getUniversityStrip = cache(
  async (locale: string): Promise<StripUniversity[]> => {
    const rows = await db.university.findMany({
      where: { visibility: "live", archivedAt: null },
      orderBy: [{ homepageSort: "asc" }, { name: "asc" }],
      take: 30,
      select: {
        slug: true,
        name: true,
        shortName: true,
        city: { select: { nameI18n: true } },
        state: { select: { nameI18n: true } },
      },
    });
    return rows.map((row) => ({
      slug: row.slug,
      name: row.shortName?.trim() || row.name,
      fullName: row.name,
      initials: universityInitials(row.name),
      location: formatLocation(
        localizedName(row.city.nameI18n, locale),
        localizedName(row.state.nameI18n, locale),
      ),
    }));
  },
);

export type FilterOption = { value: string; label: string };

export type FilterOptions = {
  states: FilterOption[];
  cities: FilterOption[];
  courses: FilterOption[];
};

/**
 * The choices the filter panel offers.
 *
 * Only values that would actually return something: an empty filter is a dead
 * end for the visitor. Cities narrow to the chosen state, which is what makes
 * the State → City pair usable.
 */
export const getFilterOptions = cache(
  async (locale: string, stateSlug: string | null): Promise<FilterOptions> => {
    const hasLiveUniversity = { some: { visibility: "live" as const } };

    const [states, cities, courses] = await Promise.all([
      db.state.findMany({
        where: { universities: hasLiveUniversity },
        select: { slug: true, nameI18n: true },
      }),
      db.city.findMany({
        where: {
          universities: hasLiveUniversity,
          ...(stateSlug ? { state: { slug: stateSlug } } : {}),
        },
        select: { slug: true, nameI18n: true },
      }),
      db.course.findMany({
        where: {
          universityCourses: {
            some: {
              visibility: "live",
              university: { visibility: "live" },
            },
          },
        },
        select: {
          slug: true,
          translations: { select: { locale: true, name: true } },
        },
      }),
    ]);

    const byLabel = (a: FilterOption, b: FilterOption) =>
      a.label.localeCompare(b.label, locale);

    return {
      states: states
        .map((state) => ({
          value: state.slug,
          label: localizedName(state.nameI18n, locale),
        }))
        .filter((option) => option.label)
        .sort(byLabel),
      cities: cities
        .map((city) => ({
          value: city.slug,
          label: localizedName(city.nameI18n, locale),
        }))
        .filter((option) => option.label)
        .sort(byLabel),
      courses: courses
        .map((course) => ({
          value: course.slug,
          label: pickTranslation(course.translations, locale)?.name ?? "",
        }))
        .filter((option) => option.label)
        .sort(byLabel),
    };
  },
);

export type UniversityCourseRow = {
  courseSlug: string;
  name: string;
  specialisation: string;
  durationYears: number | null;
  mode: string;
  totalFee: number;
  totalFeeMax: number | null;
  feeIsStartingFrom: boolean;
  feePerYear: number | null;
  minPercentGeneral: number | null;
  minPercentReserved: number | null;
  requiredSubjects: string | null;
  eligibilityText: string | null;
  feeNotes: string | null;
  seats: number | null;
  applicationFee: number | null;
  applicationLastDate: Date | null;
  admissionStatus: AdmissionStatusFilter | null;
  exams: string[];
  /** Last year's closing ranks from the official counselling, newest first. */
  cutoffs: (CutoffRow & { sourceUrl: string })[];
};

/** Another campus of the same university brand. */
export type SisterCampus = { slug: string; name: string; location: string };

export type UniversityDetail = {
  slug: string;
  name: string;
  /** The brand shared with sister campuses, and those campuses (live ones). */
  groupName: string | null;
  campuses: SisterCampus[];
  logo: StoredVariants | null;
  photos: { variants: StoredVariants; alt: string }[];
  shortName: string | null;
  type: UniversityTypeFilter;
  establishedYear: number | null;
  location: string;
  city: string;
  state: string;
  citySlug: string;
  stateSlug: string;
  address: string | null;
  websiteUrl: string;
  approvals: string[];
  naacGrade: NaacGradeKey | null;
  nirfRank: number | null;
  nirfCategory: string | null;
  nirfYear: number | null;
  campusAcres: number | null;
  hostel: HostelKind | null;
  hostelFeeMin: number | null;
  hostelFeeMax: number | null;
  admissionStatus: AdmissionStatusFilter | null;
  placementYear: number | null;
  /** The team's placement rating, 1–5 stars; null = not rated. */
  placementLevel: number | null;
  placementPercent: number | null;
  highestPackageLpa: number | null;
  averagePackageLpa: number | null;
  medianPackageLpa: number | null;
  topRecruiters: string[];
  overviewShort: string | null;
  about: string | null;
  highlights: string[];
  facilities: string[];
  admissionProcess: string | null;
  otherRankings: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  courses: UniversityCourseRow[];
  importantDates: {
    event: DateEventKey;
    date: Date;
    isTentative: boolean;
    notes: string | null;
    /** The course it is for, or null for every course. */
    courseSlug: string | null;
  }[];
  scholarships: {
    name: string;
    criteria: string;
    benefit: string;
    applicableCourses: string | null;
    howToApply: string | null;
  }[];
  faqs: { question: string; answer: string }[];
};

/**
 * Everything one university page shows (UNI-01, UNI-02).
 *
 * Returns null for an unknown or still-hidden university, and the page turns
 * that into a 404. Sections with nothing in them come back empty so the page
 * can leave them out rather than showing an empty heading.
 */
export const getUniversityBySlug = cache(
  async (slug: string, locale: string): Promise<UniversityDetail | null> => {
    const translationsIn = {
      where: { locale: { in: [locale, "en"] } },
    };

    const row = await db.university.findFirst({
      where: { slug, visibility: "live" },
      select: {
        slug: true,
        name: true,
        shortName: true,
        type: true,
        establishedYear: true,
        address: true,
        websiteUrl: true,
        approvals: true,
        naacGrade: true,
        nirfRank: true,
        nirfCategory: true,
        nirfYear: true,
        campusAcres: true,
        hostel: true,
        hostelFeeMin: true,
        hostelFeeMax: true,
        admissionStatus: true,
        placementYear: true,
        placementLevel: true,
        placementPercent: true,
        highestPackageLpa: true,
        averagePackageLpa: true,
        medianPackageLpa: true,
        topRecruiters: true,
        city: { select: { slug: true, nameI18n: true } },
        state: { select: { slug: true, nameI18n: true } },
        group: {
          select: {
            name: true,
            universities: {
              where: { visibility: "live", slug: { not: slug } },
              orderBy: { name: "asc" },
              select: {
                slug: true,
                name: true,
                city: { select: { nameI18n: true } },
                state: { select: { nameI18n: true } },
              },
            },
          },
        },
        translations: { ...translationsIn },
        courses: {
          where: { visibility: "live" },
          orderBy: [{ isPopular: "desc" }, { totalFee: "asc" }],
          select: {
            specialisation: true,
            durationYears: true,
            mode: true,
            totalFee: true,
            totalFeeMax: true,
            feeIsStartingFrom: true,
            feePerYear: true,
            minPercentGeneral: true,
            minPercentReserved: true,
            requiredSubjects: true,
            seats: true,
            applicationFee: true,
            applicationLastDate: true,
            admissionStatus: true,
            course: {
              select: {
                slug: true,
                translations: { select: { locale: true, name: true } },
              },
            },
            translations: { ...translationsIn },
            exams: {
              select: { entranceExam: { select: { name: true } } },
            },
            cutoffs: {
              orderBy: [{ year: "desc" }, { category: "asc" }],
              select: { ...cutoffSelect, sourceUrl: true },
            },
          },
        },
        importantDates: {
          orderBy: { date: "asc" },
          select: {
            event: true,
            date: true,
            isTentative: true,
            universityCourse: {
              select: { course: { select: { slug: true } } },
            },
            translations: { ...translationsIn },
          },
        },
        scholarships: {
          orderBy: { sortOrder: "asc" },
          select: { translations: { ...translationsIn } },
        },
        faqs: {
          where: { visibility: "live" },
          orderBy: { sortOrder: "asc" },
          select: { translations: { ...translationsIn } },
        },
        logo: { select: { variants: true } },
        images: {
          orderBy: [{ sortOrder: "asc" }, { mediaId: "asc" }],
          select: { media: { select: { variants: true, altI18n: true } } },
        },
      },
    });

    if (!row) return null;

    const text = pickTranslation(row.translations, locale);
    const city = localizedName(row.city.nameI18n, locale);
    const state = localizedName(row.state.nameI18n, locale);

    return {
      slug: row.slug,
      name: row.name,
      groupName: row.group?.name ?? null,
      campuses: (row.group?.universities ?? []).map((campus) => ({
        slug: campus.slug,
        name: campus.name,
        location: formatLocation(
          localizedName(campus.city.nameI18n, locale),
          localizedName(campus.state.nameI18n, locale),
        ),
      })),
      shortName: row.shortName,
      type: toUrlValue(row.type) as UniversityTypeFilter,
      establishedYear: row.establishedYear,
      city,
      state,
      citySlug: row.city.slug,
      stateSlug: row.state.slug,
      location: formatLocation(city, state),
      address: row.address,
      websiteUrl: row.websiteUrl,
      approvals: row.approvals,
      naacGrade: row.naacGrade
        ? (toUrlValue(row.naacGrade) as NaacGradeKey)
        : null,
      nirfRank: row.nirfRank,
      nirfCategory: row.nirfCategory,
      nirfYear: row.nirfYear,
      campusAcres: num(row.campusAcres),
      hostel: row.hostel,
      hostelFeeMin: row.hostelFeeMin,
      hostelFeeMax: row.hostelFeeMax,
      admissionStatus: row.admissionStatus
        ? (toUrlValue(row.admissionStatus) as AdmissionStatusFilter)
        : null,
      placementYear: row.placementYear,
      placementLevel: row.placementLevel,
      placementPercent: num(row.placementPercent),
      highestPackageLpa: num(row.highestPackageLpa),
      averagePackageLpa: num(row.averagePackageLpa),
      medianPackageLpa: num(row.medianPackageLpa),
      topRecruiters: row.topRecruiters,
      overviewShort: text?.overviewShort ?? null,
      about: text?.about ?? null,
      highlights: text?.highlights ?? [],
      facilities: text?.facilities ?? [],
      admissionProcess: text?.admissionProcess ?? null,
      otherRankings: text?.otherRankings ?? null,
      seoTitle: text?.seoTitle ?? null,
      seoDescription: text?.seoDescription ?? null,
      courses: row.courses.map((course) => {
        const courseText = pickTranslation(course.translations, locale);
        return {
          courseSlug: course.course.slug,
          name: pickTranslation(course.course.translations, locale)?.name ?? "",
          specialisation: course.specialisation,
          durationYears: num(course.durationYears),
          mode: toUrlValue(course.mode),
          totalFee: course.totalFee,
          totalFeeMax: course.totalFeeMax,
          feeIsStartingFrom: course.feeIsStartingFrom,
          feePerYear: course.feePerYear,
          minPercentGeneral: num(course.minPercentGeneral),
          minPercentReserved: num(course.minPercentReserved),
          requiredSubjects: course.requiredSubjects,
          eligibilityText: courseText?.eligibilityText ?? null,
          feeNotes: courseText?.feeNotes ?? null,
          seats: course.seats,
          applicationFee: course.applicationFee,
          applicationLastDate: course.applicationLastDate,
          admissionStatus: course.admissionStatus
            ? (toUrlValue(course.admissionStatus) as AdmissionStatusFilter)
            : null,
          exams: course.exams.map((link) => link.entranceExam.name),
          cutoffs: course.cutoffs.map((cutoff) => ({
            ...toCutoffRow(cutoff),
            sourceUrl: cutoff.sourceUrl,
          })),
        };
      }),
      importantDates: row.importantDates.map((date) => ({
        event: toUrlValue(date.event) as DateEventKey,
        date: date.date,
        isTentative: date.isTentative,
        notes: pickTranslation(date.translations, locale)?.notes ?? null,
        courseSlug: date.universityCourse?.course.slug ?? null,
      })),
      scholarships: row.scholarships
        .map((scholarship) => pickTranslation(scholarship.translations, locale))
        .filter((translation) => translation !== undefined)
        .map((translation) => ({
          name: translation.name,
          criteria: translation.criteria,
          benefit: translation.benefit,
          applicableCourses: translation.applicableCourses,
          howToApply: translation.howToApply,
        })),
      faqs: row.faqs
        .map((faq) => pickTranslation(faq.translations, locale))
        .filter((translation) => translation !== undefined)
        .map((translation) => ({
          question: translation.question,
          answer: translation.answer,
        })),
      logo: row.logo ? readVariants(row.logo.variants) : null,
      photos: row.images.map((image) => ({
        variants: readVariants(image.media.variants),
        alt: localizedName(image.media.altI18n, locale),
      })),
    };
  },
);

/** Every live university slug — used to link and to build sitemaps later. */
export const getLiveUniversitySlugs = cache(async (): Promise<string[]> => {
  const rows = await db.university.findMany({
    where: { visibility: "live" },
    select: { slug: true },
  });
  return rows.map((row) => row.slug);
});

/** A state or city listing page's own name, or null when the slug is unknown. */
export const getPlaceName = cache(
  async (
    kind: "state" | "city",
    slug: string,
    locale: string,
  ): Promise<string | null> => {
    const row =
      kind === "state"
        ? await db.state.findUnique({
            where: { slug },
            select: { nameI18n: true },
          })
        : await db.city.findUnique({
            where: { slug },
            select: { nameI18n: true },
          });

    if (!row) return null;
    return localizedName(row.nameI18n, locale) || null;
  },
);

/**
 * Every course in the catalogue, for the lead form's "Course" question.
 *
 * Unlike the search filter, this is not limited to courses that already have a
 * live college: a student may ask about a course before the client has added a
 * college that teaches it, and that enquiry is still worth having.
 */
export const getAllCourseOptions = cache(
  async (locale: string): Promise<FilterOption[]> => {
    const courses = await db.course.findMany({
      // A course the team has hidden or archived is not offered to students.
      where: { visibility: "live", archivedAt: null },
      orderBy: { sortOrder: "asc" },
      select: {
        slug: true,
        translations: { select: { locale: true, name: true } },
      },
    });

    return courses
      .map((course) => ({
        value: course.slug,
        label: pickTranslation(course.translations, locale)?.name ?? "",
      }))
      .filter((option) => option.label);
  },
);

/**
 * Live universities by id, as cards, in the order the ids were given (a
 * student's "My colleges", newest first). A university hidden since it was
 * saved simply drops out.
 */
export async function getUniversityCardsByIds(
  ids: string[],
  locale: string,
): Promise<UniversityCard[]> {
  if (ids.length === 0) return [];
  const rows = await db.university.findMany({
    where: { id: { in: ids }, visibility: "live" },
    select: { ...cardSelect, id: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toCard(row, locale, null)] : [];
  });
}
