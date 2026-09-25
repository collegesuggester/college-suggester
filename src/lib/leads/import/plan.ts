import catalogue from "../../../../data/catalogue.json";
import { normaliseIndianMobile } from "@/lib/contact";

import { MANUAL_SOURCES, type ManualSource } from "../manual-lead-schema";
import type { ColumnMapping, LeadField } from "./columns";

/**
 * Turning the rows of a sheet into leads, one row at a time (LEAD-08).
 *
 * Every row gets one of three answers: **ok** (a lead to save), **invalid**
 * (with the reasons, in the admin's words: "Mobile number has 9 digits") or
 * **repeated** (the same number appeared earlier in the same sheet). Whether a
 * number is already in the CRM is decided later, against the database. Pure,
 * so every rule is unit-tested.
 */

export type PlannedLead = {
  name: string;
  phone: string;
  whatsappPhone: string | null;
  email: string | null;
  classQualification: string | null;
  courseText: string | null;
  cityText: string | null;
  stateText: string | null;
  entranceExam: string | null;
  percentage: number | null;
  budget: { min: number | null; max: number | null } | null;
  sourceChannel: ManualSource;
  campaign: string | null;
  enquiryDate: string | null;
  remarks: string | null;
};

export type PlannedRow =
  | { row: number; status: "ok"; lead: PlannedLead }
  | { row: number; status: "invalid"; errors: string[] }
  | { row: number; status: "repeated"; phone: string; firstRow: number };

export type PlanDefaults = {
  /** Used for a row whose Source cell is blank. */
  source: ManualSource;
  campaign: string | null;
};

const SOURCE_VALUES = new Set<string>(MANUAL_SOURCES.map((s) => s.value));

/** "₹2-5 Lakh", "₹2–5 lakh" and "2 - 5 lakh" are the same choice. */
function looseKey(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‐-―−]/g, "-")
    .replace(/[^a-z0-9.+-]+/g, "");
}

const BUDGETS = new Map(
  catalogue.budgetRanges.map((range) => [
    looseKey(range.label),
    { min: range.min, max: range.max },
  ]),
);

const SOURCES = new Map<string, ManualSource>(
  catalogue.importSources
    .filter((source) => SOURCE_VALUES.has(source.channel))
    .map((source) => [looseKey(source.label), source.channel as ManualSource]),
);
// The channel names themselves ("walk_in") are accepted too.
for (const source of MANUAL_SOURCES) {
  SOURCES.set(looseKey(source.value), source.value);
  SOURCES.set(looseKey(source.label), source.value);
}

/** Exact wording of the template's dropdown → the value the form stores. */
const CLASS_QUALIFICATIONS = new Map<string, string>([
  ["class10", "class-10"],
  ["class12appearing", "class-12"],
  ["class12", "class-12"],
  ["class12passed", "class-12-passed"],
  ["diploma", "diploma"],
  ["graduate", "graduate"],
  ["other", "other"],
]);

function cell(row: string[], index: number | null): string {
  return index === null ? "" : (row[index] ?? "").trim();
}

/** Excel shows a long number as 9.87654321E9 when the column is too narrow. */
function plainNumber(text: string): string {
  return /^\d+(\.\d+)?e\+?\d+$/i.test(text)
    ? String(Math.round(Number(text)))
    : text;
}

/** The reason a mobile number was refused, in words. */
export function phoneProblem(text: string): string {
  const digits = plainNumber(text).replace(/\D/g, "");
  if (digits === "") return "Mobile number is missing.";
  const national =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  if (national.length !== 10) {
    return `Mobile number has ${national.length} ${national.length === 1 ? "digit" : "digits"} (it needs 10).`;
  }
  return "Mobile number must start with 6, 7, 8 or 9.";
}

/** "22-09-2026", "22/09/2026" or "2026-09-22" → "2026-09-22"; null if not a date. */
export function readEnquiryDate(text: string): string | null {
  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(text);
  const [year, month, day] = dayFirst
    ? [dayFirst[3]!, dayFirst[2]!, dayFirst[1]!]
    : iso
      ? [iso[1]!, iso[2]!, iso[3]!]
      : [null, null, null];
  if (!year || !month || !day) return null;

  const parsed = new Date(
    `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T00:00:00Z`,
  );
  const valid =
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCMonth() + 1 === Number(month) &&
    parsed.getUTCDate() === Number(day);
  return valid ? parsed.toISOString().slice(0, 10) : null;
}

function optional(text: string, max: number, label: string, errors: string[]) {
  if (text === "") return null;
  if (text.length > max) {
    errors.push(`${label} is longer than ${max} characters.`);
    return null;
  }
  return text;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks every row of the sheet. `rows` are the data rows (the header row is
 * not among them); the row numbers reported are the sheet's own (header = 1).
 */
export function planLeadImport(input: {
  rows: string[][];
  mapping: ColumnMapping;
  defaults: PlanDefaults;
}): PlannedRow[] {
  const { rows, mapping, defaults } = input;
  const firstRowOf = new Map<string, number>();
  const planned: PlannedRow[] = [];

  rows.forEach((cells, index) => {
    const rowNumber = index + 2;
    const at = (field: LeadField) => cell(cells, mapping[field]);
    const errors: string[] = [];

    const nameText = at("name");
    if (nameText.length < 2) errors.push("Student name is missing.");
    else if (nameText.length > 80) {
      errors.push("Student name is longer than 80 characters.");
    }

    const phoneText = plainNumber(at("phone"));
    const phone = normaliseIndianMobile(phoneText);
    if (!phone) errors.push(phoneProblem(at("phone")));

    const whatsappText = plainNumber(at("whatsapp"));
    const whatsappPhone = whatsappText
      ? normaliseIndianMobile(whatsappText)
      : null;
    if (whatsappText && !whatsappPhone) {
      errors.push(`WhatsApp number: ${phoneProblem(whatsappText)}`);
    }

    const emailText = at("email");
    const email =
      emailText === "" ? null : EMAIL.test(emailText) ? emailText : null;
    if (emailText !== "" && email === null) {
      errors.push("Email address isn't valid.");
    }

    const classText = at("classQualification");
    const classQualification =
      classText === ""
        ? null
        : (CLASS_QUALIFICATIONS.get(
            looseKey(classText).replace(/[()-]/g, ""),
          ) ?? classText.slice(0, 60));

    const percentText = at("percentage").replace(/%/g, "").trim();
    let percentage: number | null = null;
    if (percentText !== "") {
      const value = Number(percentText);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        errors.push("12th percentage must be a number from 0 to 100.");
      } else {
        percentage = value;
      }
    }

    const budgetText = at("budget");
    let budget: PlannedLead["budget"] = null;
    if (budgetText !== "") {
      budget = BUDGETS.get(looseKey(budgetText)) ?? null;
      if (budget === null) {
        errors.push(`Budget "${budgetText}" isn't one of the budget ranges.`);
      }
    }

    const sourceText = at("source");
    let sourceChannel = defaults.source;
    if (sourceText !== "") {
      const found = SOURCES.get(looseKey(sourceText));
      if (found) sourceChannel = found;
      else errors.push(`Source "${sourceText}" isn't one of the sources.`);
    }

    const dateText = at("enquiryDate");
    let enquiryDate: string | null = null;
    if (dateText !== "") {
      enquiryDate = readEnquiryDate(dateText);
      if (enquiryDate === null) {
        errors.push("Enquiry date isn't a date (use DD-MM-YYYY).");
      }
    }

    const courseText = optional(at("course"), 100, "Course", errors);
    const cityText = optional(at("city"), 80, "Preferred city", errors);
    const stateText = optional(at("state"), 60, "Preferred state", errors);
    const entranceExam = optional(
      at("entranceExam"),
      60,
      "Entrance exam",
      errors,
    );
    const campaign =
      optional(at("campaign"), 100, "Campaign", errors) ?? defaults.campaign;
    const remarks = optional(at("remarks"), 500, "Remarks", errors);

    if (errors.length > 0 || !phone) {
      planned.push({ row: rowNumber, status: "invalid", errors });
      return;
    }

    const firstRow = firstRowOf.get(phone);
    if (firstRow !== undefined) {
      planned.push({ row: rowNumber, status: "repeated", phone, firstRow });
      return;
    }
    firstRowOf.set(phone, rowNumber);

    planned.push({
      row: rowNumber,
      status: "ok",
      lead: {
        name: nameText,
        phone,
        whatsappPhone,
        email,
        classQualification,
        courseText,
        cityText,
        stateText,
        entranceExam,
        percentage,
        budget,
        sourceChannel,
        campaign,
        enquiryDate,
        remarks,
      },
    });
  });

  return planned;
}

/**
 * Splits new leads between partners in turn: one partner gets all of them,
 * several share them evenly. No partner leaves them unassigned.
 */
export function assignInTurn<T>(
  items: T[],
  partnerIds: string[],
): { item: T; partnerId: string | null }[] {
  return items.map((item, index) => ({
    item,
    partnerId:
      partnerIds.length === 0 ? null : partnerIds[index % partnerIds.length]!,
  }));
}
