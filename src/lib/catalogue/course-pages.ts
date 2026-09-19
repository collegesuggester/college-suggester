/**
 * The rules behind the course pages (CRS-01…03). Pure, so they are tested.
 *
 * Everything a course page states comes from the colleges that offer it:
 * the fee range is the cheapest and dearest live fee, the percentage range
 * the lowest and highest published minimum. Nothing is estimated, and a
 * number is left out when no college has published it.
 */

/** One live college's row for a course, as the page needs it. */
export type OfferingRow = {
  universityId: string;
  totalFee: number;
  minPercentGeneral: number | null;
  durationYears: number | null;
  mode: string;
  exams: string[];
};

export type CourseStats = {
  collegeCount: number;
  feeMin: number | null;
  feeMax: number | null;
  percentMin: number | null;
  percentMax: number | null;
  durationMin: number | null;
  durationMax: number | null;
  /** Teaching modes on offer, in a fixed order: full-time first. */
  modes: string[];
  /** Entrance exams any college accepts, alphabetical. */
  exams: string[];
};

const MODE_ORDER = ["full_time", "part_time", "online", "distance"];

function range(values: (number | null)[]): [number | null, number | null] {
  const known = values.filter(
    (value): value is number => value !== null && Number.isFinite(value),
  );
  return known.length > 0
    ? [Math.min(...known), Math.max(...known)]
    : [null, null];
}

export function courseStats(rows: OfferingRow[]): CourseStats {
  const [feeMin, feeMax] = range(rows.map((row) => row.totalFee));
  const [percentMin, percentMax] = range(
    rows.map((row) => row.minPercentGeneral),
  );
  const [durationMin, durationMax] = range(
    rows.map((row) => row.durationYears),
  );

  return {
    collegeCount: new Set(rows.map((row) => row.universityId)).size,
    feeMin,
    feeMax,
    percentMin,
    percentMax,
    durationMin,
    durationMax,
    modes: MODE_ORDER.filter((mode) => rows.some((row) => row.mode === mode)),
    exams: [...new Set(rows.flatMap((row) => row.exams))].sort((a, b) =>
      a.localeCompare(b, "en"),
    ),
  };
}

/**
 * Whether a course gets a public page. A page with no college and no
 * description would be empty — bad for the student and for Google — so the
 * course appears the day either exists.
 */
export function isCourseListable(course: {
  collegeCount: number;
  hasDescription: boolean;
}): boolean {
  return course.collegeCount > 0 || course.hasDescription;
}

/** "4" or "4–5": durations as a short range, trimmed of ".0". */
export function durationRange(
  min: number | null,
  max: number | null,
): string | null {
  if (min === null || max === null) return null;
  const trim = (value: number) => String(Number(value.toFixed(1)));
  return min === max ? trim(min) : `${trim(min)}–${trim(max)}`;
}

/** "60%" or "50–75%". */
export function percentRange(
  min: number | null,
  max: number | null,
): string | null {
  if (min === null || max === null) return null;
  const trim = (value: number) => String(Number(value.toFixed(2)));
  return min === max ? `${trim(min)}%` : `${trim(min)}–${trim(max)}%`;
}

export function coursePath(categorySlug: string, courseSlug: string): string {
  return `/courses/${categorySlug}/${courseSlug}`;
}

export function universityCoursePath(
  universitySlug: string,
  courseSlug: string,
): string {
  return `/universities/${universitySlug}/courses/${courseSlug}`;
}
