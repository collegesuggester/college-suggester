/**
 * The client's Top-20 list (data/top-universities.json) and the rules for
 * loading it. Pure, so the data file itself is checked by a unit test: a typo
 * in an exam slug or a fee that runs backwards fails the build, not the
 * loader half-way through.
 */

export type TopUniversity = {
  order: number;
  name: string;
  shortName: string;
  type: string;
  state: string;
  city: string;
  website: string;
  feeMin: number;
  feeMax: number | null;
  feeIsStartingFrom?: boolean;
  minPercent: number | null;
  eligibility: string;
  exams: string[];
  /** Null = the client gave no rating for this campus. */
  placementLevel: number | null;
  feeNotes?: string;
  /**
   * Facts read from the university's own website, each with the page it came
   * from. Applied only to fields still empty, so nothing an admin typed is
   * overwritten.
   */
  details?: {
    address?: string;
    pincode?: string;
    naacGrade?: "a_plus_plus" | "a_plus" | "a";
    approvals?: string[];
    establishedYear?: number;
    campusAcres?: number;
    nirf?: { rank: number; category: string; year: number };
    hostel?: "both" | "boys" | "girls" | "none";
    sourceUrls: string[];
  };
  /** Shown in Popular universities on the homepage. */
  showOnHomepage?: boolean;
  /** The brand shared with sister campuses (each campus stays its own university). */
  group?: string;
  /** Other names this university may already have in the catalogue. */
  matchNames: string[];
};

export type TopUniversityList = {
  course: string;
  universities: TopUniversity[];
};

/** Case, spacing and curly quotes don't matter when matching names. */
export function nameKey(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** The catalogue name that already stands for this university, if any. */
export function findExistingName(
  entry: Pick<TopUniversity, "name" | "matchNames">,
  existingNames: string[],
): string | undefined {
  const wanted = new Set([entry.name, ...entry.matchNames].map(nameKey));
  return existingNames.find((name) => wanted.has(nameKey(name)));
}

/** Everything wrong with the list, as sentences; empty when it is fine. */
export function topUniversityProblems(
  list: TopUniversityList,
  known: { examSlugs: string[]; stateNames: string[]; typeLabels: string[] },
): string[] {
  const problems: string[] = [];
  const seenNames = new Set<string>();
  const seenOrders = new Set<number>();

  for (const u of list.universities) {
    const at = `${u.name}:`;
    const key = nameKey(u.name);
    if (seenNames.has(key)) problems.push(`${at} listed twice.`);
    seenNames.add(key);
    if (seenOrders.has(u.order))
      problems.push(`${at} order ${u.order} repeats.`);
    seenOrders.add(u.order);

    if (!known.stateNames.includes(u.state)) {
      problems.push(`${at} unknown state "${u.state}".`);
    }
    if (!known.typeLabels.includes(u.type)) {
      problems.push(`${at} unknown university type "${u.type}".`);
    }
    if (!/^https:\/\//.test(u.website)) {
      problems.push(`${at} website must start with https://.`);
    }
    for (const slug of u.exams) {
      if (!known.examSlugs.includes(slug)) {
        problems.push(`${at} unknown entrance exam "${slug}".`);
      }
    }
    if (u.exams.length === 0) problems.push(`${at} no admission route.`);
    if (!(u.feeMin > 0)) problems.push(`${at} fee must be above zero.`);
    if (u.feeMax !== null && u.feeMax < u.feeMin) {
      problems.push(`${at} highest fee is below the lowest.`);
    }
    if (u.feeIsStartingFrom && u.feeMax !== null) {
      problems.push(`${at} a "starting from" fee has no highest fee.`);
    }
    if (
      u.placementLevel !== null &&
      (!Number.isInteger(u.placementLevel) ||
        u.placementLevel < 1 ||
        u.placementLevel > 5)
    ) {
      problems.push(`${at} placement level must be 1 to 5.`);
    }
    if (u.minPercent !== null && (u.minPercent <= 0 || u.minPercent > 100)) {
      problems.push(`${at} minimum percentage must be 1 to 100.`);
    }
  }
  return problems;
}
