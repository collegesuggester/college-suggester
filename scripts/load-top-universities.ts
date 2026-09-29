/**
 * Loads the client's Top-20 list (data/top-universities.json) as HIDDEN
 * drafts: one university and one B.Tech CSE course row each.
 *
 * Run: npm run db:load-top
 *
 * Safe to re-run. A university already in the catalogue (matched by name) is
 * kept as it is, apart from its placement level; a course row that already
 * exists is never overwritten. Nothing is ever set live: the figures are the
 * client's approximations, and a university goes live only after the team has
 * checked them against the official notice and entered the verified date and
 * source (ADM-10).
 *
 * With --live (npm run db:load-top -- --live) the list is instead published as
 * an approximate first fill, so the client can see a populated site: each
 * record is stamped with today's date, its source and a plain statement that
 * the figures are approximate and unchecked with the university. The site's
 * "approximate, subject to the notification" note already sits beside every
 * fee, and the admin edits whatever is wrong.
 */
import "dotenv/config";

import { readFileSync } from "node:fs";
import path from "node:path";

import { recordAudit } from "../src/lib/audit/record";
import {
  findExistingName,
  topUniversityProblems,
  type TopUniversity,
  type TopUniversityList,
} from "../src/lib/catalogue/top-universities";
import {
  UNIVERSITY_TYPE_BY_LABEL,
  universityTypeFromLabel,
} from "../src/lib/catalogue/university-type";
import { createPrismaClient } from "../src/lib/db/client";
import { slugify, universitySlug } from "../src/lib/slug";

const NOTE =
  "From the client's Top-20 list. Fees, eligibility and placement level are the client's approximate figures: check them against the official 2026-27 notice, then add the source and the date checked before making this live.";

/** States keep their names per language; the list uses the English one. */
function stateName(value: unknown): string {
  return (value as { en?: string } | null)?.en ?? "";
}

const LIVE = process.argv.includes("--live");
const VERIFIED_BY =
  "Approximate first fill from public web sources (not checked with the university)";
const TODAY = new Date(new Date().toISOString().slice(0, 10));

const db = createPrismaClient(process.env.DATABASE_URL!);

/**
 * Facts read from the university's own site (each with its page as source):
 * added only to fields that are still empty, so an admin's edits stand.
 */
async function addSourcedDetails(
  id: string,
  details: TopUniversity["details"],
) {
  if (!details) return;
  const current = await db.university.findUniqueOrThrow({
    where: { id },
    select: {
      address: true,
      pincode: true,
      naacGrade: true,
      approvals: true,
      establishedYear: true,
      campusAcres: true,
      nirfRank: true,
      hostel: true,
      dataSourceUrls: true,
    },
  });
  await db.university.update({
    where: { id },
    data: {
      ...(current.address === null && details.address
        ? { address: details.address }
        : {}),
      ...(current.pincode === null && details.pincode
        ? { pincode: details.pincode }
        : {}),
      ...(current.naacGrade === null && details.naacGrade
        ? { naacGrade: details.naacGrade }
        : {}),
      ...(current.approvals.length === 0 && details.approvals
        ? { approvals: details.approvals }
        : {}),
      ...(current.establishedYear === null && details.establishedYear
        ? { establishedYear: details.establishedYear }
        : {}),
      ...(current.campusAcres === null && details.campusAcres
        ? { campusAcres: details.campusAcres }
        : {}),
      ...(current.nirfRank === null && details.nirf
        ? {
            nirfRank: details.nirf.rank,
            nirfCategory: details.nirf.category,
            nirfYear: details.nirf.year,
          }
        : {}),
      ...(current.hostel === null && details.hostel
        ? { hostel: details.hostel }
        : {}),
      dataSourceUrls: [
        ...new Set([...current.dataSourceUrls, ...details.sourceUrls]),
      ],
    },
  });
}

/** A one-line overview from the record's own facts; only when none exists. */
async function addOverview(id: string, entry: TopUniversity) {
  const has = await db.universityTranslation.findUnique({
    where: { universityId_locale: { universityId: id, locale: "en" } },
    select: { id: true },
  });
  if (has) return;
  const article = /^[aeiou]/i.test(entry.type) ? "an" : "a";
  await db.universityTranslation.create({
    data: {
      universityId: id,
      locale: "en",
      overviewShort: `${entry.name} is ${article} ${entry.type.toLowerCase()} in ${entry.city}, ${entry.state}, offering B.Tech Computer Science and Engineering.`,
    },
  });
}

/** Publishes the approximate first fill (see the header). */
async function publish(id: string, website: string) {
  await db.university.update({
    where: { id },
    data: {
      visibility: "live",
      lastVerifiedOn: TODAY,
      verifiedBy: VERIFIED_BY,
      dataSourceUrls: (
        await db.university.findUniqueOrThrow({
          where: { id },
          select: { dataSourceUrls: true },
        })
      ).dataSourceUrls.includes(website)
        ? undefined
        : { push: website },
    },
  });
}

async function main() {
  const list = JSON.parse(
    readFileSync(
      path.resolve(process.cwd(), "data", "top-universities.json"),
      "utf8",
    ),
  ) as TopUniversityList;

  const [states, exams, course] = await Promise.all([
    db.state.findMany({ select: { id: true, nameI18n: true, slug: true } }),
    db.entranceExam.findMany({ select: { id: true, slug: true } }),
    db.course.findUnique({
      where: { slug: list.course },
      select: { id: true },
    }),
  ]);
  if (!course)
    throw new Error(`Course "${list.course}" is not in the catalogue.`);
  const examIdBySlug = new Map(exams.map((exam) => [exam.slug, exam.id]));

  const problems = topUniversityProblems(list, {
    examSlugs: exams.map((exam) => exam.slug),
    stateNames: states.map((state) => stateName(state.nameI18n)),
    typeLabels: Object.keys(UNIVERSITY_TYPE_BY_LABEL),
  });
  if (problems.length > 0) {
    throw new Error(
      `data/top-universities.json has problems:\n${problems.join("\n")}`,
    );
  }

  const counts = { created: 0, updated: 0, courseAdded: 0, courseKept: 0 };

  for (const entry of list.universities) {
    const state = states.find((s) => stateName(s.nameI18n) === entry.state)!;
    const existingNames = (
      await db.university.findMany({ select: { name: true } })
    ).map((u) => u.name);
    const existingName = findExistingName(entry, existingNames);

    const group = entry.group
      ? await db.universityGroup.upsert({
          where: { slug: slugify(entry.group) },
          update: {},
          create: { slug: slugify(entry.group), name: entry.group },
          select: { id: true },
        })
      : null;

    let universityId: string;
    if (existingName) {
      const row = await db.university.findFirstOrThrow({
        where: { name: existingName },
        select: { id: true },
      });
      if (entry.placementLevel !== null) {
        await db.university.update({
          where: { id: row.id },
          data: { placementLevel: entry.placementLevel },
        });
      }
      if (group) {
        await db.university.update({
          where: { id: row.id },
          data: { groupId: group.id },
        });
      }
      await addSourcedDetails(row.id, entry.details);
      universityId = row.id;
      if (entry.showOnHomepage) {
        await db.university.update({
          where: { id: row.id },
          data: { showOnHomepage: true },
        });
      }
      counts.updated += 1;
    } else {
      const baseCity = slugify(entry.city);
      const city =
        (await db.city.findFirst({
          where: {
            stateId: state.id,
            slug: { in: [baseCity, `${baseCity}-${state.slug}`] },
          },
        })) ??
        (await db.city.create({
          data: {
            slug: (await db.city.findUnique({ where: { slug: baseCity } }))
              ? `${baseCity}-${state.slug}`
              : baseCity,
            stateId: state.id,
            nameI18n: { en: entry.city },
          },
        }));

      const created = await db.university.create({
        data: {
          name: entry.name,
          slug: universitySlug(entry.shortName, entry.city),
          shortName: entry.shortName,
          type: universityTypeFromLabel(entry.type),
          stateId: state.id,
          cityId: city.id,
          websiteUrl: entry.website,
          dataSourceUrls: [entry.website],
          placementLevel: entry.placementLevel,
          groupId: group?.id ?? null,
          homepageSort: entry.order,
          showOnHomepage: entry.showOnHomepage ?? false,
          visibility: "hidden",
          adminNotes: NOTE,
        },
        select: { id: true },
      });
      universityId = created.id;
      counts.created += 1;
      await addSourcedDetails(created.id, entry.details);
    }
    await addOverview(universityId, entry);
    if (LIVE) await publish(universityId, entry.website);

    const has = await db.universityCourse.findUnique({
      where: {
        universityId_courseId_specialisation: {
          universityId,
          courseId: course.id,
          specialisation: "",
        },
      },
      select: { id: true },
    });
    if (has) {
      counts.courseKept += 1;
      if (LIVE) {
        await db.universityCourse.update({
          where: { id: has.id },
          data: {
            visibility: "live",
            dataSourceUrl: entry.website,
            lastVerifiedOn: TODAY,
          },
        });
      }
      continue;
    }

    await db.universityCourse.create({
      data: {
        universityId,
        courseId: course.id,
        durationYears: 4,
        totalFee: entry.feeMin,
        totalFeeMax: entry.feeMax,
        feeIsStartingFrom: entry.feeIsStartingFrom ?? false,
        minPercentGeneral: entry.minPercent,
        visibility: LIVE ? "live" : "hidden",
        dataSourceUrl: LIVE ? entry.website : null,
        lastVerifiedOn: LIVE ? TODAY : null,
        exams: {
          create: entry.exams.map((slug) => ({
            entranceExamId: examIdBySlug.get(slug)!,
          })),
        },
        translations: {
          create: {
            locale: "en",
            eligibilityText: entry.eligibility,
            feeNotes: entry.feeNotes ?? null,
          },
        },
      },
    });
    counts.courseAdded += 1;
  }

  // A script has no signed-in person: the log names the script instead.
  await recordAudit(
    db,
    { id: null, name: "Server script (npm run db:load-top)", role: null },
    {
      action: LIVE ? "university.bulk_publish" : "university.bulk_load",
      entityType: "university",
      entityLabel: "Top-20 list",
      summary: LIVE
        ? `Loaded and published the Top-20 list as an approximate first fill: ${counts.created} added, ${counts.updated} updated.`
        : `Loaded the Top-20 list as hidden drafts: ${counts.created} added, ${counts.updated} updated.`,
      changes: { ...counts, live: LIVE },
    },
  );

  console.log(
    `Top-20 list: ${counts.created} universities added, ${counts.updated} already there (placement level set), ${counts.courseAdded} B.Tech CSE rows added, ${counts.courseKept} left as they were. ${LIVE ? "Published as an approximate first fill." : "All hidden."}`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
