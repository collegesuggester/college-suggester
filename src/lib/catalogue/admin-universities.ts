import "server-only";

import { cache } from "react";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";

import { localizedName } from "./format";
import { paginate, type Page } from "./university-list";
import { universityPath } from "./university-paths";

/**
 * Reading universities for the admin panel (ADM-02, ADM-07, ADM-09).
 *
 * Unlike the public pages, the admin sees everything: Live, Hidden and
 * Archived. Archived ones sit in their own tab, out of the way but one click
 * from being restored.
 */

export const UNIVERSITY_VIEWS = ["all", "live", "hidden", "archived"] as const;
export type UniversityView = (typeof UNIVERSITY_VIEWS)[number];

export function isUniversityView(value: unknown): value is UniversityView {
  return UNIVERSITY_VIEWS.includes(value as UniversityView);
}

export type AdminUniversityRow = {
  id: string;
  name: string;
  shortName: string | null;
  slug: string;
  type: string;
  visibility: "live" | "hidden";
  archived: boolean;
  location: string;
  courseCount: number;
  lastVerifiedOn: Date | null;
  updatedAt: Date;
};

const PAGE_SIZE = 25;

function whereFrom(
  view: UniversityView,
  q: string,
): Prisma.UniversityWhereInput {
  const where: Prisma.UniversityWhereInput =
    view === "archived"
      ? { archivedAt: { not: null } }
      : view === "all"
        ? { archivedAt: null }
        : { archivedAt: null, visibility: view };

  const text = q.trim();
  if (text) {
    const slug = slugify(text);
    where.OR = [
      { name: { contains: text, mode: "insensitive" } },
      { shortName: { contains: text, mode: "insensitive" } },
      ...(slug
        ? [{ slug: { contains: slug } }, { city: { slug: { contains: slug } } }]
        : []),
    ];
  }
  return where;
}

export const listUniversitiesForAdmin = cache(
  async ({
    view,
    q,
    page,
  }: {
    view: UniversityView;
    q: string;
    page: number;
  }): Promise<Page<AdminUniversityRow>> => {
    const rows = await db.university.findMany({
      where: whereFrom(view, q),
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        shortName: true,
        slug: true,
        type: true,
        visibility: true,
        archivedAt: true,
        lastVerifiedOn: true,
        updatedAt: true,
        city: { select: { nameI18n: true } },
        state: { select: { nameI18n: true } },
        _count: { select: { courses: true } },
      },
    });

    return paginate(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        shortName: row.shortName,
        slug: row.slug,
        type: row.type,
        visibility: row.visibility,
        archived: row.archivedAt !== null,
        location: [
          localizedName(row.city.nameI18n, "en"),
          localizedName(row.state.nameI18n, "en"),
        ]
          .filter(Boolean)
          .join(", "),
        courseCount: row._count.courses,
        lastVerifiedOn: row.lastVerifiedOn,
        updatedAt: row.updatedAt,
      })),
      page,
      PAGE_SIZE,
    );
  },
);

export const countUniversitiesByView = cache(
  async (): Promise<Record<UniversityView, number>> => {
    const [live, hidden, archived] = await Promise.all([
      db.university.count({ where: { archivedAt: null, visibility: "live" } }),
      db.university.count({
        where: { archivedAt: null, visibility: "hidden" },
      }),
      db.university.count({ where: { archivedAt: { not: null } } }),
    ]);
    return { all: live + hidden, live, hidden, archived };
  },
);

export type AdminUniversity = NonNullable<
  Awaited<ReturnType<typeof loadUniversity>>
>;

async function loadUniversity(id: string) {
  const row = await db.university.findUnique({
    where: { id },
    include: {
      state: { select: { slug: true, nameI18n: true } },
      city: { select: { slug: true, nameI18n: true } },
      translations: { where: { locale: "en" } },
      group: { select: { name: true } },
      _count: {
        select: {
          courses: true,
          importantDates: true,
          scholarships: true,
          faqs: true,
          images: true,
        },
      },
    },
  });
  if (!row) return null;

  // Where the page sends people while it is archived.
  const redirect = row.archivedAt
    ? await db.slugRedirect.findUnique({
        where: { fromPath: universityPath(row.slug) },
        select: { toPath: true, hits: true },
      })
    : null;

  const cutoffCount = await db.admissionCutoff.count({
    where: { universityCourse: { universityId: id } },
  });

  return {
    ...row,
    cutoffCount,
    english: row.translations[0] ?? null,
    groupName: row.group?.name ?? null,
    stateName: localizedName(row.state.nameI18n, "en"),
    cityName: localizedName(row.city.nameI18n, "en"),
    redirect,
  };
}

export const getUniversityForAdmin = cache(
  async (id: string): Promise<AdminUniversity | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    return loadUniversity(id);
  },
);

/** Cities already in the catalogue, suggested as the editor types. */
export const getCityNames = cache(async (): Promise<string[]> => {
  const cities = await db.city.findMany({ select: { nameI18n: true } });
  return [...new Set(cities.map((city) => localizedName(city.nameI18n, "en")))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "en"));
});
