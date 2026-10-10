/**
 * A student's academic details (DASH-02): what they add in My profile so
 * their mentor can suggest colleges that fit. Stored on their lead, where
 * the admin and their partner read it. Pure, so the rules are unit-tested;
 * error messages are keys into the "Student" translations.
 */
import { CLASS_QUALIFICATIONS } from "@/lib/leads/lead-schema";

export const STREAMS = [
  "pcm",
  "pcb",
  "pcmb",
  "commerce",
  "arts",
  "other",
] as const;
export type Stream = (typeof STREAMS)[number];

export const BOARDS = ["cbse", "icse", "state", "other"] as const;
export type Board = (typeof BOARDS)[number];

export type ClassQualification = (typeof CLASS_QUALIFICATIONS)[number];

export type Academics = {
  classQualification: ClassQualification | null;
  class10Percentage: number | null;
  /** Class 12 percentage: the same figure the enquiry form asks for. */
  percentage: number | null;
  class12Stream: Stream | null;
  class12Board: Board | null;
  passingYear: number | null;
  entranceExam: string | null;
  entranceRank: number | null;
};

export const NO_ACADEMICS: Academics = {
  classQualification: null,
  class10Percentage: null,
  percentage: null,
  class12Stream: null,
  class12Board: null,
  passingYear: null,
  entranceExam: null,
  entranceRank: null,
};

export type AcademicsError =
  | "error_percentage"
  | "error_year"
  | "error_rank"
  | "error_exam"
  | "error_choice";
export type AcademicsErrors = Partial<Record<keyof Academics, AcademicsError>>;

/** The highest rank accepted: more candidates than any Indian exam has. */
export const MAX_RANK = 3_000_000;

function oneOf<T extends string>(
  list: readonly T[],
  value: string,
): T | null | undefined {
  if (value === "") return null;
  return list.includes(value as T) ? (value as T) : undefined;
}

function percent(value: string): number | null | undefined {
  if (value === "") return null;
  const text = value.replace(/%$/, "").trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return undefined;
  const number = Number(text);
  return number <= 100 ? number : undefined;
}

export function parseAcademics(
  input: Record<string, string>,
  currentYear: number,
): { ok: true; values: Academics } | { ok: false; errors: AcademicsErrors } {
  const get = (key: keyof Academics) => (input[key] ?? "").trim();
  const errors: AcademicsErrors = {};

  const classQualification = oneOf(
    CLASS_QUALIFICATIONS,
    get("classQualification"),
  );
  if (classQualification === undefined) {
    errors.classQualification = "error_choice";
  }
  const class12Stream = oneOf(STREAMS, get("class12Stream"));
  if (class12Stream === undefined) errors.class12Stream = "error_choice";
  const class12Board = oneOf(BOARDS, get("class12Board"));
  if (class12Board === undefined) errors.class12Board = "error_choice";

  const class10Percentage = percent(get("class10Percentage"));
  if (class10Percentage === undefined) {
    errors.class10Percentage = "error_percentage";
  }
  const percentage = percent(get("percentage"));
  if (percentage === undefined) errors.percentage = "error_percentage";

  let passingYear: number | null = null;
  if (get("passingYear")) {
    passingYear = /^\d{4}$/.test(get("passingYear"))
      ? Number(get("passingYear"))
      : NaN;
    if (
      !Number.isInteger(passingYear) ||
      passingYear < currentYear - 30 ||
      passingYear > currentYear + 3
    ) {
      errors.passingYear = "error_year";
    }
  }

  const entranceExam = get("entranceExam") || null;
  if (entranceExam && entranceExam.length > 60) {
    errors.entranceExam = "error_exam";
  }

  let entranceRank: number | null = null;
  const rankText = get("entranceRank").replace(/[,\s]/g, "");
  if (rankText) {
    entranceRank = /^\d{1,7}$/.test(rankText) ? Number(rankText) : NaN;
    if (
      !Number.isInteger(entranceRank) ||
      entranceRank < 1 ||
      entranceRank > MAX_RANK
    ) {
      errors.entranceRank = "error_rank";
    } else if (!entranceExam) {
      // A rank means nothing without the exam it is in.
      errors.entranceExam = "error_exam";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    values: {
      classQualification: classQualification ?? null,
      class10Percentage: class10Percentage ?? null,
      percentage: percentage ?? null,
      class12Stream: class12Stream ?? null,
      class12Board: class12Board ?? null,
      passingYear,
      entranceExam,
      entranceRank,
    },
  };
}

/** Reads a lead's stored values back, ignoring anything unexpected. */
export function readAcademics(lead: {
  classQualification: string | null;
  class10Percentage: { toString(): string } | number | null;
  percentage: { toString(): string } | number | null;
  class12Stream: string | null;
  class12Board: string | null;
  passingYear: number | null;
  entranceExam: string | null;
  entranceRank: number | null;
}): Academics {
  const number = (value: { toString(): string } | number | null) =>
    value === null ? null : Number(value.toString());
  return {
    classQualification:
      oneOf(CLASS_QUALIFICATIONS, lead.classQualification ?? "") ?? null,
    class10Percentage: number(lead.class10Percentage),
    percentage: number(lead.percentage),
    class12Stream: oneOf(STREAMS, lead.class12Stream ?? "") ?? null,
    class12Board: oneOf(BOARDS, lead.class12Board ?? "") ?? null,
    passingYear: lead.passingYear,
    entranceExam: lead.entranceExam,
    entranceRank: lead.entranceRank,
  };
}

/** For the staff pages, which are English. */
export const STREAM_LABELS: Record<Stream, string> = {
  pcm: "Science (PCM)",
  pcb: "Science (PCB)",
  pcmb: "Science (PCMB)",
  commerce: "Commerce",
  arts: "Arts / Humanities",
  other: "Other",
};

export const BOARD_LABELS: Record<Board, string> = {
  cbse: "CBSE",
  icse: "ICSE / ISC",
  state: "State board",
  other: "Other board",
};

/**
 * One line for the partner's sheet and lists: "10th 82% · 12th 78% · Science
 * (PCM), CBSE, 2026 · JEE Main rank 45,210". Empty when nothing is known.
 */
export function academicsLine(values: Academics): string {
  const parts: string[] = [];
  if (values.class10Percentage !== null) {
    parts.push(`10th ${values.class10Percentage}%`);
  }
  if (values.percentage !== null) parts.push(`12th ${values.percentage}%`);
  const school = [
    values.class12Stream ? STREAM_LABELS[values.class12Stream] : null,
    values.class12Board ? BOARD_LABELS[values.class12Board] : null,
    values.passingYear ? String(values.passingYear) : null,
  ].filter(Boolean);
  if (school.length > 0) parts.push(school.join(", "));
  if (values.entranceExam) {
    parts.push(
      values.entranceRank
        ? `${values.entranceExam} rank ${values.entranceRank.toLocaleString("en-IN")}`
        : values.entranceExam,
    );
  }
  return parts.join(" · ");
}

/** "pcm" → "Science (PCM)"; anything else → null. */
export function streamLabel(value: string | null): string | null {
  return STREAMS.includes(value as Stream)
    ? STREAM_LABELS[value as Stream]
    : null;
}

/** "cbse" → "CBSE"; anything else → null. */
export function boardLabel(value: string | null): string | null {
  return BOARDS.includes(value as Board) ? BOARD_LABELS[value as Board] : null;
}
