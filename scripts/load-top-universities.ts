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
 */
import "dotenv/config";

import { readFileSync } from "node:fs";
import path from "node:path";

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
      dataSourceUrls: [
        ...new Set([...current.dataSourceUrls, ...details.sourceUrls]),
      ],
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
          visibility: "hidden",
          adminNotes: NOTE,
        },
        select: { id: true },
      });
      universityId = created.id;
      counts.created += 1;
      await addSourcedDetails(created.id, entry.details);
    }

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
        visibility: "hidden",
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

  console.log(
    `Top-20 list: ${counts.created} universities added, ${counts.updated} already there (placement level set), ${counts.courseAdded} B.Tech CSE rows added, ${counts.courseKept} left as they were. All hidden.`,
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
