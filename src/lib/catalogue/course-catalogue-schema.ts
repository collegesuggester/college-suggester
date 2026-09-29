import { z } from "@/lib/zod";

import { slugify } from "@/lib/slug";

/**
 * The course catalogue as the admin edits it (CRS-03): the fields (Engineering,
 * Management…) and the courses inside them, with the words students read on
 * the course pages. English only for now — content translation is deferred.
 * Messages are sentences for the English-only admin. Pure, so every rule is
 * unit-tested.
 */

export const COURSE_LEVELS = [
  "ug",
  "pg",
  "diploma",
  "integrated",
  "phd",
] as const;
export type CourseLevelValue = (typeof COURSE_LEVELS)[number];

export const COURSE_LEVEL_LABELS: Record<CourseLevelValue, string> = {
  ug: "Undergraduate (UG)",
  pg: "Postgraduate (PG)",
  diploma: "Diploma",
  integrated: "Integrated (UG + PG)",
  phd: "PhD",
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function blankToUndefined(value: unknown): unknown {
  if (typeof value !== "string") return value ?? undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

const requiredText = (label: string, min: number, max: number) =>
  z
    .string(`${label} is required.`)
    .trim()
    .min(min, `${label} is required.`)
    .max(max, `${label} can be at most ${max} characters.`);

const optionalText = (label: string, max: number) =>
  z
    .preprocess(
      blankToUndefined,
      z
        .string()
        .max(max, `${label} can be at most ${max} characters.`)
        .optional(),
    )
    .transform((value) => value ?? null);

/** Blank = made from the name; otherwise cleaned into a web-address slug. */
const optionalSlug = z
  .preprocess((value) => {
    const text = blankToUndefined(value);
    return typeof text === "string" ? slugify(text) || text : text;
  }, z.string().max(80, "The web address can be at most 80 characters.").regex(SLUG, "The web address can only use English letters, numbers and hyphens.").optional())
  .transform((value) => value ?? null);

// ----------------------------------------------------------------- Course

const courseFields = {
  name: requiredText("Name", 2, 120),
  categorySlug: z
    .string("Choose the field this course belongs to.")
    .trim()
    .regex(SLUG, "Choose the field this course belongs to."),
  level: z.enum(COURSE_LEVELS, "Choose the level."),
  typicalDurationYears: z
    .preprocess(
      (value) => {
        const text = blankToUndefined(value);
        return typeof text === "string" ? Number(text) : text;
      },
      z
        .number("Typical duration must be a number.")
        .refine(Number.isFinite, "Typical duration must be a number.")
        .refine((n) => n > 0, "Typical duration must be more than 0 years.")
        .refine((n) => n <= 10, "Typical duration can't be more than 10 years.")
        .refine(
          (n) => Number.isInteger(n * 2),
          "Duration goes in half years: 1, 1.5, 2…",
        )
        .optional(),
    )
    .transform((value) => value ?? null),

  // What students read. Blank is fine: the page leaves that section out.
  shortDescription: optionalText("Short description", 200),
  overview: optionalText("Overview", 5000),
  eligibilitySummary: optionalText("Eligibility", 1500),
  careerScope: optionalText("Career scope", 3000),
  admissionProcess: optionalText("Admission process", 3000),
  seoTitle: optionalText("Title in Google", 70),
  seoDescription: optionalText("Description in Google", 170),
};

export const courseSchema = z.object(courseFields);
export const newCourseSchema = z.object({
  ...courseFields,
  slug: optionalSlug,
});

export type CourseValues = z.output<typeof courseSchema>;
export type NewCourseValues = z.output<typeof newCourseSchema>;
export type CourseField = keyof z.input<typeof newCourseSchema>;
export type CourseErrors = Partial<Record<CourseField, string>>;

function firstErrors<T extends string>(
  issues: { path: PropertyKey[]; message: string }[],
): Partial<Record<T, string>> {
  const errors: Partial<Record<T, string>> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as T] = issue.message;
    }
  }
  return errors;
}

export function parseCourse(input: unknown, isNew: boolean) {
  const result = (isNew ? newCourseSchema : courseSchema).safeParse(input);
  if (result.success) {
    return { ok: true as const, values: result.data as NewCourseValues };
  }
  return {
    ok: false as const,
    errors: firstErrors<CourseField>(result.error.issues),
  };
}

// --------------------------------------------------------------- Category

export const categorySchema = z.object({
  name: requiredText("Name", 2, 60),
  slug: optionalSlug,
});

export type CategoryValues = z.output<typeof categorySchema>;
export type CategoryField = keyof z.input<typeof categorySchema>;

export function parseCategory(input: unknown) {
  const result = categorySchema.safeParse(input);
  return result.success
    ? { ok: true as const, values: result.data }
    : {
        ok: false as const,
        errors: firstErrors<CategoryField>(result.error.issues),
      };
}

/**
 * The web address a new course or field gets: the typed one, else made from
 * the name. Dots inside abbreviations are dropped, not turned into hyphens,
 * so "B.Tech" becomes "btech" like the existing courses (btech-cse, mtech).
 */
export function slugFor(typed: string | null, name: string): string {
  return typed ?? slugify(name.replace(/\./g, ""));
}

// --------------------------------------------------------------- Archiving

export type CourseRedirectOption = { path: string; label: string };

/**
 * Where an archived course's page sends visitors: the field it was in, or the
 * whole list — never a dead end, so links from Google keep working. When it
 * was the last live course in its field, that field's page will be gone, so
 * the whole list comes first.
 */
export function courseArchiveRedirectOptions(category: {
  slug: string;
  name: string;
  /** Another live, unarchived course remains in the field. */
  hasOtherCourses: boolean;
}): CourseRedirectOption[] {
  const field = {
    path: `/courses/${category.slug}`,
    label: `Courses in ${category.name}`,
  };
  const all = { path: "/courses", label: "All courses" };
  return category.hasOtherCourses ? [field, all] : [all, field];
}

/** Redirects stay inside the course pages; nothing else is ever a target. */
export function isCourseRedirectTarget(path: string): boolean {
  return /^\/courses(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(path);
}

export function courseAddress(categorySlug: string, courseSlug: string) {
  return `/courses/${categorySlug}/${courseSlug}`;
}

// ------------------------------------------------------------- Page status

/**
 * Whether the public page exists, in words for the editor. A course page
 * needs a live college or a written overview, or it would be empty.
 */
export function pageStatus(course: {
  visible: boolean;
  archived: boolean;
  collegeCount: number;
  hasDescription: boolean;
}): { live: boolean; note: string } {
  if (course.archived)
    return { live: false, note: "Archived: its page redirects." };
  if (!course.visible) return { live: false, note: "Hidden: no page." };
  if (course.collegeCount === 0 && !course.hasDescription) {
    return {
      live: false,
      note: "No page yet: add an overview, or wait for a live college that offers it.",
    };
  }
  return { live: true, note: "Has a page." };
}
