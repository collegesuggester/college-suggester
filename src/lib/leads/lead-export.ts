/**
 * The leads Excel export, admin only (ADM-04; partners never export, PRT-09).
 *
 * Pure, so the layout and the safety rule are unit-tested. Lead fields come
 * from strangers (a website form, a pasted sheet), so any cell that begins
 * with = + - or @ is prefixed with an apostrophe: without it Excel would run
 * it as a formula (CSV / formula injection).
 */

export type ExportLead = {
  code: string;
  createdAt: Date;
  name: string;
  phone: string | null;
  whatsappPhone: string | null;
  email: string | null;
  classQualification: string | null;
  course: string | null;
  percentage: number | null;
  entranceExam: string | null;
  city: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  status: string;
  sourceChannel: string;
  campaign: string | null;
  origin: string;
  partnerCode: string | null;
  partnerName: string | null;
  enquiryCount: number;
  lastEnquiredAt: Date;
  nextFollowUpAt: Date | null;
  lastRemark: string | null;
  phoneVerified: boolean;
};

/** The header row, in the order of every data row. */
export const EXPORT_HEADINGS = [
  "Lead ID",
  "Received",
  "Name",
  "Mobile",
  "WhatsApp",
  "Email",
  "Class / Qualification",
  "Course",
  "12th %",
  "Entrance Exam",
  "City",
  "Budget From (Rs)",
  "Budget To (Rs)",
  "Status",
  "Source",
  "Campaign",
  "How it arrived",
  "Partner ID",
  "Partner",
  "Enquiries",
  "Last Enquired",
  "Next Follow-up",
  "Last Remark",
  "Verified Number",
] as const;

/** Never let a stranger's text run as a formula. */
export function safeCell(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

const IST = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "2026-09-25 14:30", in Indian time. */
export function istStamp(date: Date | null): string {
  if (!date) return "";
  return IST.format(date).replace(",", "");
}

/** 919876543210 → "+91 98765 43210". */
export function exportPhone(phone: string | null): string {
  if (!phone) return "";
  return /^91[0-9]{10}$/.test(phone)
    ? `+91 ${phone.slice(2, 7)} ${phone.slice(7)}`
    : `+${phone}`;
}

/** Words for the codes: "walk_in" → "Walk in". */
export function exportWords(code: string): string {
  const text = code.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One lead as a row of plain values, matching EXPORT_HEADINGS. */
export function exportRow(lead: ExportLead): (string | number)[] {
  return [
    lead.code,
    istStamp(lead.createdAt),
    safeCell(lead.name),
    exportPhone(lead.phone),
    exportPhone(lead.whatsappPhone),
    safeCell(lead.email),
    safeCell(lead.classQualification),
    safeCell(lead.course),
    lead.percentage ?? "",
    safeCell(lead.entranceExam),
    safeCell(lead.city),
    lead.budgetMin ?? "",
    lead.budgetMax ?? "",
    exportWords(lead.status),
    exportWords(lead.sourceChannel),
    safeCell(lead.campaign),
    exportWords(lead.origin),
    lead.partnerCode ?? "",
    safeCell(lead.partnerName),
    lead.enquiryCount,
    istStamp(lead.lastEnquiredAt),
    istStamp(lead.nextFollowUpAt),
    safeCell(lead.lastRemark),
    lead.phoneVerified ? "Yes" : "No",
  ];
}

/** A file name that says what and when: leads-2026-09-25.xlsx. */
export function exportFileName(now: Date): string {
  return `leads-${istStamp(now).slice(0, 10)}.xlsx`;
}
