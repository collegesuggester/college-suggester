import { universitySlug } from "@/lib/slug";

import {
  type ScholarshipValues,
  type FaqValues,
  parseFaq,
  parseImportantDate,
  parseScholarship,
  type DateEvent,
} from "../university-extras-schema";
import {
  parseUniversityCourse,
  type UniversityCourseValues,
} from "../university-course-schema";
import { parseUniversity, type UniversityValues } from "../university-schema";

import {
  admissionStatusFrom,
  cellText,
  COLUMNS,
  dateEventFrom,
  dateText,
  directAdmissionFrom,
  EXAMPLE_MARKER,
  hostelFrom,
  modeFrom,
  naacGradeFrom,
  nameKey,
  normaliseHeading,
  REQUIRED_WHEN_LIVE,
  type SheetKey,
  SHEETS,
  splitList,
  universityTypeFrom,
  visibilityFrom,
  yesNoFrom,
} from "./template";

/**
 * Turns a filled-in University Data Template into a plan: what would be
 * added, changed or replaced, and every problem found — with its sheet, row
 * and column, in words the client's team can act on. Nothing is saved here.
 *
 * Every row goes through the same rules as the admin forms, so a file can't
 * put anything on the website that the forms would refuse. Pure: the
 * database's current state comes in as `lookups`, so every rule is tested.
 */

export type RawSheet = { name: string; data: unknown[][] };

export type ImportLookups = {
  /** nameKey(course name) → slug, e.g. "b.tech - computer science (cse)" → "btech-cse" */
  courseSlugByName: Map<string, string>;
  examSlugByName: Map<string, string>;
  stateSlugByName: Map<string, string>;
  /** Universities already on the site, by nameKey(name). */
  existingUniversities: Map<
    string,
    {
      id: string;
      slug: string;
      visibility: "live" | "hidden";
      archived: boolean;
      courseSlugs: string[];
      counts: { dates: number; scholarships: number; faqs: number };
    }
  >;
  /** Every web address in use, to keep new ones unique. */
  takenSlugs: Set<string>;
};

export type ImportIssue = {
  level: "error" | "warning";
  sheet: string;
  /** The Excel row number, as the client sees it; 0 for the whole sheet. */
  row: number;
  column: string | null;
  message: string;
};

export type PlannedUniversity = {
  key: string;
  row: number;
  existingId: string | null;
  slug: string;
  visibility: "live" | "hidden";
  showOnHomepage: boolean | null;
  values: UniversityValues;
};

export type PlannedCourse = {
  universityKey: string;
  row: number;
  values: UniversityCourseValues;
  live: boolean;
};

export type PlannedDate = {
  universityKey: string;
  row: number;
  /** A course of this university, or null for every course. */
  courseSlug: string | null;
  event: DateEvent;
  date: string;
  isTentative: boolean;
  notes: string | null;
  sourceUrl: string | null;
};

export type PlannedScholarship = {
  universityKey: string;
  row: number;
  values: ScholarshipValues;
};

export type PlannedFaq = {
  universityKey: string;
  row: number;
  values: FaqValues;
};

export type ImportPlan = {
  universities: PlannedUniversity[];
  /** Existing universities the other sheets refer to: nameKey → id. */
  existingIds: Record<string, string>;
  courses: PlannedCourse[];
  dates: PlannedDate[];
  scholarships: PlannedScholarship[];
  faqs: PlannedFaq[];
};

export type ImportSummary = {
  universitiesAdded: number;
  universitiesUpdated: number;
  universitiesLive: number;
  courses: number;
  coursesLive: number;
  dates: number;
  scholarships: number;
  faqs: number;
  /** What existing dates, scholarships and FAQs the file replaces. */
  replaced: { dates: number; scholarships: number; faqs: number };
};

export const MAX_ROWS_PER_SHEET = 2000;

type Row = { number: number; get: (column: string) => unknown };

/** Rows of one sheet as heading → cell, skipping blanks and the example row. */
function readRows(
  sheet: RawSheet | undefined,
  key: SheetKey,
  required: boolean,
  issues: ImportIssue[],
): Row[] {
  const sheetName = SHEETS[key];
  if (!sheet) {
    if (required) {
      issues.push({
        level: "error",
        sheet: sheetName,
        row: 0,
        column: null,
        message: `The file has no "${sheetName}" sheet. Use the University Data Template.`,
      });
    }
    return [];
  }

  const headings = (sheet.data[0] ?? []).map(normaliseHeading);
  const index = new Map(headings.map((heading, i) => [heading, i]));
  const missing = Object.values(COLUMNS[key]).filter(
    (heading) => !index.has(heading),
  );
  if (missing.length > 0) {
    issues.push({
      level: "error",
      sheet: sheetName,
      row: 1,
      column: null,
      message: `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Download the latest template and copy the rows into it.`,
    });
    return [];
  }

  const rows: Row[] = [];
  sheet.data.slice(1).forEach((cells, i) => {
    const values = cells ?? [];
    if (values.every((cell) => cellText(cell) === "")) return;
    if (cellText(values[0]).includes(EXAMPLE_MARKER)) return;
    rows.push({
      number: i + 2,
      get: (column) => values[index.get(column)!] ?? null,
    });
  });

  if (rows.length > MAX_ROWS_PER_SHEET) {
    issues.push({
      level: "error",
      sheet: sheetName,
      row: 0,
      column: null,
      message: `${rows.length} rows is more than ${MAX_ROWS_PER_SHEET}. Split the file into smaller batches.`,
    });
    return [];
  }
  return rows;
}

/** Schema field → template heading, so errors point at the right column. */
function reporter(
  issues: ImportIssue[],
  sheet: string,
  row: number,
  fieldColumns: Record<string, string>,
) {
  return {
    error(column: string | null, message: string) {
      issues.push({ level: "error", sheet, row, column, message });
    },
    warning(column: string | null, message: string) {
      issues.push({ level: "warning", sheet, row, column, message });
    },
    fieldErrors(errors: Partial<Record<string, string>>) {
      for (const [field, message] of Object.entries(errors)) {
        if (message) {
          issues.push({
            level: "error",
            sheet,
            row,
            column: fieldColumns[field] ?? null,
            message,
          });
        }
      }
    },
  };
}

/** A dropdown cell: blank, a known word, or an error naming the column. */
function choice<T>(
  raw: unknown,
  read: (text: string) => T | undefined,
  column: string,
  report: ReturnType<typeof reporter>,
): T | undefined | null {
  const text = cellText(raw);
  if (!text) return null;
  const value = read(text);
  if (value === undefined) {
    report.error(
      column,
      `"${text}" isn't one of the choices. Pick it from the dropdown.`,
    );
  }
  return value;
}

function lines(text: string) {
  return splitList(text).join("\n");
}

export function planImport(
  sheets: RawSheet[],
  lookups: ImportLookups,
): { plan: ImportPlan; issues: ImportIssue[]; summary: ImportSummary } {
  const issues: ImportIssue[] = [];
  const byName = new Map(sheets.map((sheet) => [sheet.name.trim(), sheet]));
  const plan: ImportPlan = {
    universities: [],
    existingIds: {},
    courses: [],
    dates: [],
    scholarships: [],
    faqs: [],
  };

  // ---------------------------------------------------------- Universities
  const U = COLUMNS.universities;
  const inFile = new Map<string, PlannedUniversity>();
  // Rows that couldn't be read: other sheets point back to them.
  const problemRows = new Map<string, number>();
  const newSlugs = new Set<string>();

  for (const row of readRows(
    byName.get(SHEETS.universities),
    "universities",
    true,
    issues,
  )) {
    const report = reporter(issues, SHEETS.universities, row.number, {
      ...U,
      stateSlug: U.state,
    });
    const text = (column: string) => cellText(row.get(column));

    const name = text(U.name);
    const key = nameKey(name);
    if (key && inFile.has(key)) {
      report.error(
        U.name,
        `"${name}" is already on row ${inFile.get(key)!.row}. Each university goes on one row.`,
      );
      continue;
    }

    const visibility = choice(row.get(U.show), visibilityFrom, U.show, report);
    if (visibility === null)
      report.error(U.show, "Choose Yes - Live or No - Hidden.");
    const live = visibility === "live";

    if (live) {
      for (const field of REQUIRED_WHEN_LIVE.universities) {
        if (!text(U[field])) {
          report.error(
            U[field],
            "Required for a university shown on the website. Fill it, or set Show on website? to No - Hidden.",
          );
        }
      }
    }

    const type = choice(row.get(U.type), universityTypeFrom, U.type, report);
    const stateText = text(U.state);
    const stateSlug = stateText
      ? lookups.stateSlugByName.get(nameKey(stateText))
      : "";
    if (stateText && !stateSlug) {
      report.error(
        U.state,
        `"${stateText}" isn't a state or UT in the list. Pick it from the dropdown.`,
      );
    }
    const naac = choice(
      row.get(U.naacGrade),
      naacGradeFrom,
      U.naacGrade,
      report,
    );
    const hostel = choice(row.get(U.hostel), hostelFrom, U.hostel, report);
    const status = choice(
      row.get(U.admissionStatus),
      admissionStatusFrom,
      U.admissionStatus,
      report,
    );
    const claim = choice(
      row.get(U.withoutDonationClaim),
      yesNoFrom,
      U.withoutDonationClaim,
      report,
    );
    const onHomepage = choice(
      row.get(U.showOnHomepage),
      yesNoFrom,
      U.showOnHomepage,
      report,
    );

    if (text(U.logoFile) || text(U.imageFiles)) {
      report.warning(
        U.logoFile,
        "Image file names aren't imported. Upload the logo and photos in the university's Images tab.",
      );
    }

    const parsed = parseUniversity({
      name,
      shortName: text(U.shortName),
      type: type ?? "",
      establishedYear: text(U.establishedYear),
      stateSlug: stateSlug ?? "",
      city: text(U.city),
      address: text(U.address),
      pincode: text(U.pincode),
      websiteUrl: text(U.websiteUrl),
      approvals: lines(text(U.approvals)),
      naacGrade: naac ?? "",
      nirfRank: text(U.nirfRank),
      nirfCategory: text(U.nirfCategory),
      nirfYear: text(U.nirfYear),
      campusAcres: text(U.campusAcres),
      hostel: hostel ?? "",
      hostelFeeMin: text(U.hostelFeeMin),
      hostelFeeMax: text(U.hostelFeeMax),
      admissionStatus: status ?? "",
      placementYear: text(U.placementYear),
      placementPercent: text(U.placementPercent),
      highestPackageLpa: text(U.highestPackageLpa),
      averagePackageLpa: text(U.averagePackageLpa),
      medianPackageLpa: text(U.medianPackageLpa),
      topRecruiters: lines(text(U.topRecruiters)),
      withoutDonationClaim: claim === true ? "on" : "",
      claimProofUrl: text(U.claimProofUrl),
      dataSourceUrls: lines(text(U.dataSourceUrls)),
      lastVerifiedOn: dateText(row.get(U.lastVerifiedOn)),
      verifiedBy: text(U.verifiedBy),
      adminNotes: text(U.adminNotes),
      overviewShort: text(U.overviewShort),
      about: text(U.about),
      highlights: lines(text(U.highlights)),
      facilities: lines(text(U.facilities)),
      admissionProcess: lines(text(U.admissionProcess)),
      otherRankings: splitList(text(U.otherRankings)).join("; "),
    });
    if (!parsed.ok) {
      report.fieldErrors(parsed.errors);
      if (key) problemRows.set(key, row.number);
      continue;
    }
    if (!key || !visibility) {
      if (key) problemRows.set(key, row.number);
      continue;
    }

    const existing = lookups.existingUniversities.get(key);
    if (existing?.archived) {
      report.error(
        U.name,
        `"${name}" is archived on the website. Restore it in the admin panel first, then import again.`,
      );
      continue;
    }
    let slug = existing?.slug ?? "";
    if (!existing) {
      slug = universitySlug(
        parsed.values.shortName ?? parsed.values.name,
        parsed.values.city,
      );
      if (!slug || lookups.takenSlugs.has(slug) || newSlugs.has(slug)) {
        report.error(
          U.shortName,
          `Its web address /universities/${slug} is already used by another university. Give it a different short name.`,
        );
        continue;
      }
      newSlugs.add(slug);
    }

    const planned: PlannedUniversity = {
      key,
      row: row.number,
      existingId: existing?.id ?? null,
      slug,
      visibility,
      showOnHomepage: onHomepage ?? null,
      values: parsed.values,
    };
    inFile.set(key, planned);
    plan.universities.push(planned);
  }

  /** Finds a university by name: in this file first, then on the site. */
  function university(
    raw: unknown,
    column: string,
    report: ReturnType<typeof reporter>,
  ): { key: string; live: boolean; courseSlugs: Set<string> } | null {
    const name = cellText(raw);
    if (!name) {
      report.error(column, "Choose the university.");
      return null;
    }
    const key = nameKey(name);
    const existing = lookups.existingUniversities.get(key);
    const planned = inFile.get(key);
    if (!planned && !existing) {
      const problem = problemRows.get(key);
      if (problem) {
        report.error(
          column,
          `Fix "${name}" on row ${problem} of the Universities sheet first.`,
        );
        return null;
      }
      report.error(
        column,
        `No university called "${name}" in the Universities sheet or on the website.`,
      );
      return null;
    }
    if (existing) plan.existingIds[key] = existing.id;
    return {
      key,
      live: (planned?.visibility ?? existing?.visibility) === "live",
      courseSlugs: new Set(existing?.courseSlugs ?? []),
    };
  }

  // --------------------------------------------------------------- Courses
  const C = COLUMNS.courses;
  const courseKeys = new Map<string, number>();
  const coursesByUniversity = new Map<string, Set<string>>();

  for (const row of readRows(
    byName.get(SHEETS.courses),
    "courses",
    false,
    issues,
  )) {
    const report = reporter(issues, SHEETS.courses, row.number, {
      ...C,
      courseSlug: C.course,
    });
    const text = (column: string) => cellText(row.get(column));
    const owner = university(row.get(C.university), C.university, report);

    const courseName = text(C.course);
    const courseSlug = courseName
      ? lookups.courseSlugByName.get(nameKey(courseName))
      : undefined;
    if (courseName && !courseSlug) {
      report.error(
        C.course,
        `"${courseName}" isn't in the course list yet. Pick one from the dropdown, or ask the website team to add it.`,
      );
    }

    if (owner?.live) {
      for (const field of REQUIRED_WHEN_LIVE.courses) {
        if (!text(C[field])) {
          report.error(
            C[field],
            "Required for a course at a university shown on the website.",
          );
        }
      }
    }

    const mode = choice(row.get(C.mode), modeFrom, C.mode, report);
    const direct = choice(
      row.get(C.directAdmission),
      directAdmissionFrom,
      C.directAdmission,
      report,
    );
    const status = choice(
      row.get(C.admissionStatus),
      admissionStatusFrom,
      C.admissionStatus,
      report,
    );
    const popular = choice(
      row.get(C.isPopular),
      yesNoFrom,
      C.isPopular,
      report,
    );

    const exams: string[] = [];
    const unknownExams: string[] = [];
    for (const exam of splitList(text(C.exams))) {
      const slug = lookups.examSlugByName.get(nameKey(exam));
      if (slug) exams.push(slug);
      else unknownExams.push(exam);
    }
    if (unknownExams.length > 0) {
      report.warning(
        C.exams,
        `Not in the exam list, so left out: ${unknownExams.join(", ")}. Mention it under Eligibility if it matters.`,
      );
    }

    const parsed = parseUniversityCourse({
      courseSlug: courseSlug ?? "",
      specialisation: text(C.specialisation),
      durationYears: text(C.durationYears),
      mode: mode ?? "full_time",
      totalFee: text(C.totalFee),
      feePerYear: text(C.feePerYear),
      applicationFee: text(C.applicationFee),
      minPercentGeneral: text(C.minPercentGeneral),
      minPercentReserved: text(C.minPercentReserved),
      requiredSubjects: text(C.requiredSubjects),
      directAdmission: direct ?? "no",
      seats: text(C.seats),
      admissionStatus: status ?? "",
      applicationLastDate: dateText(row.get(C.applicationLastDate)),
      placementPercent: text(C.placementPercent),
      averagePackageLpa: text(C.averagePackageLpa),
      isPopular: popular === true ? "on" : "",
      exams,
      dataSourceUrl: text(C.dataSourceUrl),
      lastVerifiedOn: dateText(row.get(C.lastVerifiedOn)),
      eligibilityText: text(C.eligibilityText),
      feeNotes: text(C.feeNotes),
    });
    if (!parsed.ok) {
      report.fieldErrors(parsed.errors);
      continue;
    }
    if (!owner || !courseSlug) continue;

    const identity = `${owner.key}|${courseSlug}|${nameKey(parsed.values.specialisation)}`;
    if (courseKeys.has(identity)) {
      report.error(
        C.specialisation,
        `The same course is already on row ${courseKeys.get(identity)}. Give each a different specialisation.`,
      );
      continue;
    }
    courseKeys.set(identity, row.number);

    const slugs = coursesByUniversity.get(owner.key) ?? new Set();
    slugs.add(courseSlug);
    coursesByUniversity.set(owner.key, slugs);

    plan.courses.push({
      universityKey: owner.key,
      row: row.number,
      values: parsed.values,
      // Students see a course only while its university is live and its
      // fees have a date and a source (ADM-10).
      live:
        owner.live &&
        parsed.values.lastVerifiedOn !== null &&
        parsed.values.dataSourceUrl !== null,
    });
  }

  // ----------------------------------------------------------------- Dates
  const D = COLUMNS.dates;
  for (const row of readRows(
    byName.get(SHEETS.dates),
    "dates",
    false,
    issues,
  )) {
    const report = reporter(issues, SHEETS.dates, row.number, { ...D });
    const text = (column: string) => cellText(row.get(column));
    const owner = university(row.get(D.university), D.university, report);

    const event = choice(row.get(D.event), dateEventFrom, D.event, report);
    const tentative = choice(
      row.get(D.isTentative),
      yesNoFrom,
      D.isTentative,
      report,
    );

    let courseSlug: string | null = null;
    const courseName = text(D.course);
    if (courseName) {
      courseSlug = lookups.courseSlugByName.get(nameKey(courseName)) ?? null;
      const offered =
        owner &&
        courseSlug &&
        (coursesByUniversity.get(owner.key)?.has(courseSlug) ||
          owner.courseSlugs.has(courseSlug));
      if (!offered) {
        report.error(
          D.course,
          `"${courseName}" isn't a course of this university. Leave it blank for every course.`,
        );
      }
    }

    const parsed = parseImportantDate({
      event: event ?? "",
      date: dateText(row.get(D.date)),
      isTentative: tentative === true ? "on" : "",
      notes: text(D.notes),
      sourceUrl: text(D.sourceUrl),
    });
    if (!parsed.ok) {
      report.fieldErrors(parsed.errors);
      continue;
    }
    if (!owner) continue;
    plan.dates.push({
      universityKey: owner.key,
      row: row.number,
      courseSlug,
      event: parsed.values.event,
      date: parsed.values.date,
      isTentative: parsed.values.isTentative,
      notes: parsed.values.notes,
      sourceUrl: parsed.values.sourceUrl,
    });
  }

  // ---------------------------------------------------------- Scholarships
  const S = COLUMNS.scholarships;
  for (const row of readRows(
    byName.get(SHEETS.scholarships),
    "scholarships",
    false,
    issues,
  )) {
    const report = reporter(issues, SHEETS.scholarships, row.number, { ...S });
    const text = (column: string) => cellText(row.get(column));
    const owner = university(row.get(S.university), S.university, report);
    const parsed = parseScholarship({
      name: text(S.name),
      criteria: text(S.criteria),
      benefit: text(S.benefit),
      applicableCourses: splitList(text(S.applicableCourses)).join("; "),
      howToApply: text(S.howToApply),
      sourceUrl: text(S.sourceUrl),
    });
    if (!parsed.ok) {
      report.fieldErrors(parsed.errors);
      continue;
    }
    if (owner) {
      plan.scholarships.push({
        universityKey: owner.key,
        row: row.number,
        values: parsed.values,
      });
    }
  }

  // ------------------------------------------------------------------ FAQs
  const F = COLUMNS.faqs;
  for (const row of readRows(byName.get(SHEETS.faqs), "faqs", false, issues)) {
    const report = reporter(issues, SHEETS.faqs, row.number, { ...F });
    const text = (column: string) => cellText(row.get(column));
    const owner = university(row.get(F.university), F.university, report);
    const parsed = parseFaq({
      question: text(F.question),
      answer: text(F.answer),
    });
    if (!parsed.ok) {
      report.fieldErrors(parsed.errors);
      continue;
    }
    if (owner) {
      plan.faqs.push({
        universityKey: owner.key,
        row: row.number,
        values: parsed.values,
      });
    }
  }

  // --------------------------------------------------------------- Summary
  const replaced = { dates: 0, scholarships: 0, faqs: 0 };
  for (const [part, items] of [
    ["dates", plan.dates],
    ["scholarships", plan.scholarships],
    ["faqs", plan.faqs],
  ] as const) {
    for (const key of new Set(items.map((item) => item.universityKey))) {
      replaced[part] +=
        lookups.existingUniversities.get(key)?.counts[part] ?? 0;
    }
  }

  const summary: ImportSummary = {
    universitiesAdded: plan.universities.filter((u) => !u.existingId).length,
    universitiesUpdated: plan.universities.filter((u) => u.existingId).length,
    universitiesLive: plan.universities.filter((u) => u.visibility === "live")
      .length,
    courses: plan.courses.length,
    coursesLive: plan.courses.filter((course) => course.live).length,
    dates: plan.dates.length,
    scholarships: plan.scholarships.length,
    faqs: plan.faqs.length,
    replaced,
  };

  return { plan, issues, summary };
}
