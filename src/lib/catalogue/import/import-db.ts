import "server-only";

import { db } from "@/lib/db";

import {
  courseEnglishText,
  courseRecord,
  universityEnglishText,
  universityRecord,
} from "../catalogue-records";
import { resolveCity } from "../cities";
import { localizedName } from "../format";
import { universityPath } from "../university-paths";

import type { ImportLookups, ImportPlan } from "./plan";
import { nameKey } from "./template";

/**
 * The database side of the spreadsheet import: what the site already has
 * (for the plan), and applying a plan (after the preview is confirmed).
 */

export async function loadImportLookups(): Promise<ImportLookups> {
  const [courses, exams, states, universities] = await Promise.all([
    db.course.findMany({
      select: {
        slug: true,
        translations: { where: { locale: "en" }, select: { name: true } },
      },
    }),
    db.entranceExam.findMany({ select: { slug: true, name: true } }),
    db.state.findMany({ select: { slug: true, nameI18n: true } }),
    db.university.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        visibility: true,
        archivedAt: true,
        courses: {
          where: { archivedAt: null },
          select: { course: { select: { slug: true } } },
        },
        _count: {
          select: { importantDates: true, scholarships: true, faqs: true },
        },
      },
    }),
  ]);

  return {
    courseSlugByName: new Map(
      courses.flatMap((course) =>
        course.translations[0]
          ? [[nameKey(course.translations[0].name), course.slug]]
          : [],
      ),
    ),
    examSlugByName: new Map(
      exams.map((exam) => [nameKey(exam.name), exam.slug]),
    ),
    stateSlugByName: new Map(
      states.map((state) => [
        nameKey(localizedName(state.nameI18n, "en")),
        state.slug,
      ]),
    ),
    existingUniversities: new Map(
      universities.map((university) => [
        nameKey(university.name),
        {
          id: university.id,
          slug: university.slug,
          visibility: university.visibility,
          archived: university.archivedAt !== null,
          courseSlugs: university.courses.map((row) => row.course.slug),
          counts: {
            dates: university._count.importantDates,
            scholarships: university._count.scholarships,
            faqs: university._count.faqs,
          },
        },
      ]),
    ),
    takenSlugs: new Set(universities.map((university) => university.slug)),
  };
}

/**
 * Applies a confirmed plan: all of it or none of it, in one transaction.
 * The import is marked applied inside the same transaction, and only if it
 * was still a preview — so pressing Confirm twice can't import twice.
 * Returns false when it had already been applied or discarded.
 */
export async function applyImportPlan(
  importId: string,
  plan: ImportPlan,
): Promise<boolean> {
  return db.$transaction(
    async (tx) => {
      const claimed = await tx.catalogueImport.updateMany({
        where: { id: importId, status: "previewed" },
        data: { status: "applied", appliedAt: new Date() },
      });
      if (claimed.count === 0) return false;

      const [states, courses, exams] = await Promise.all([
        tx.state.findMany({ select: { id: true, slug: true } }),
        tx.course.findMany({ select: { id: true, slug: true } }),
        tx.entranceExam.findMany({ select: { id: true, slug: true } }),
      ]);
      const stateBySlug = new Map(states.map((state) => [state.slug, state]));
      const courseIdBySlug = new Map(
        courses.map((course) => [course.slug, course.id]),
      );
      const examIdBySlug = new Map(exams.map((exam) => [exam.slug, exam.id]));

      const universityIds = new Map(Object.entries(plan.existingIds));
      const idOf = (key: string) => {
        const id = universityIds.get(key);
        if (!id)
          throw new Error(
            `Import plan refers to an unknown university: ${key}`,
          );
        return id;
      };

      // Universities.
      for (const university of plan.universities) {
        const state = stateBySlug.get(university.values.stateSlug);
        if (!state)
          throw new Error(`Unknown state: ${university.values.stateSlug}`);
        const cityId = await resolveCity(tx, university.values.city, state);
        const data = {
          ...universityRecord(university.values),
          stateId: state.id,
          cityId,
          visibility: university.visibility,
          ...(university.showOnHomepage === null
            ? {}
            : { showOnHomepage: university.showOnHomepage }),
        };

        let id: string;
        if (university.existingId) {
          // Its address stays: links to it keep working.
          await tx.university.update({
            where: { id: university.existingId },
            data,
          });
          id = university.existingId;
        } else {
          const created = await tx.university.create({
            data: { ...data, slug: university.slug },
            select: { id: true },
          });
          id = created.id;
          await tx.slugRedirect.deleteMany({
            where: { fromPath: universityPath(university.slug) },
          });
        }
        universityIds.set(university.key, id);

        await tx.universityTranslation.upsert({
          where: { universityId_locale: { universityId: id, locale: "en" } },
          update: universityEnglishText(university.values),
          create: {
            universityId: id,
            locale: "en",
            ...universityEnglishText(university.values),
          },
        });
      }

      // Courses: matched by university, course and specialisation.
      for (const course of plan.courses) {
        const universityId = idOf(course.universityKey);
        const courseId = courseIdBySlug.get(course.values.courseSlug);
        if (!courseId)
          throw new Error(`Unknown course: ${course.values.courseSlug}`);

        const data = {
          ...courseRecord(course.values, courseId),
          visibility: course.live ? ("live" as const) : ("hidden" as const),
          // Listed in the file, so it is offered again.
          archivedAt: null,
        };
        const row = await tx.universityCourse.upsert({
          where: {
            universityId_courseId_specialisation: {
              universityId,
              courseId,
              specialisation: course.values.specialisation,
            },
          },
          update: data,
          create: { ...data, universityId },
          select: { id: true },
        });

        await tx.universityCourseTranslation.upsert({
          where: {
            universityCourseId_locale: {
              universityCourseId: row.id,
              locale: "en",
            },
          },
          update: courseEnglishText(course.values),
          create: {
            universityCourseId: row.id,
            locale: "en",
            ...courseEnglishText(course.values),
          },
        });
        await tx.universityCourseExam.deleteMany({
          where: { universityCourseId: row.id },
        });
        const examIds = course.values.exams.flatMap((slug) => {
          const id = examIdBySlug.get(slug);
          return id ? [id] : [];
        });
        if (examIds.length > 0) {
          await tx.universityCourseExam.createMany({
            data: examIds.map((entranceExamId) => ({
              universityCourseId: row.id,
              entranceExamId,
            })),
          });
        }
      }

      // Dates, scholarships, FAQs: the file's list replaces the university's.
      const replaced = (items: { universityKey: string }[]) => [
        ...new Set(items.map((item) => idOf(item.universityKey))),
      ];

      const dateOwners = replaced(plan.dates);
      if (dateOwners.length > 0) {
        await tx.importantDate.deleteMany({
          where: { universityId: { in: dateOwners } },
        });
      }
      for (const date of plan.dates) {
        const universityId = idOf(date.universityKey);
        const course = date.courseSlug
          ? await tx.universityCourse.findFirst({
              where: {
                universityId,
                archivedAt: null,
                course: { slug: date.courseSlug },
              },
              orderBy: { specialisation: "asc" },
              select: { id: true },
            })
          : null;
        await tx.importantDate.create({
          data: {
            universityId,
            universityCourseId: course?.id ?? null,
            event: date.event,
            date: new Date(`${date.date}T00:00:00Z`),
            isTentative: date.isTentative,
            sourceUrl: date.sourceUrl,
            translations: {
              create: { locale: "en", notes: date.notes ?? "" },
            },
          },
        });
      }

      const scholarshipOwners = replaced(plan.scholarships);
      if (scholarshipOwners.length > 0) {
        await tx.scholarship.deleteMany({
          where: { universityId: { in: scholarshipOwners } },
        });
      }
      for (const [index, scholarship] of plan.scholarships.entries()) {
        const { sourceUrl, ...english } = scholarship.values;
        await tx.scholarship.create({
          data: {
            universityId: idOf(scholarship.universityKey),
            sourceUrl,
            sortOrder: index,
            translations: { create: { locale: "en", ...english } },
          },
        });
      }

      const faqOwners = replaced(plan.faqs);
      if (faqOwners.length > 0) {
        await tx.faq.deleteMany({ where: { universityId: { in: faqOwners } } });
      }
      for (const [index, faq] of plan.faqs.entries()) {
        await tx.faq.create({
          data: {
            universityId: idOf(faq.universityKey),
            sortOrder: index,
            translations: { create: { locale: "en", ...faq.values } },
          },
        });
      }

      return true;
    },
    // A large file is a few thousand writes: allow time, but not forever.
    { timeout: 120_000, maxWait: 10_000 },
  );
}
