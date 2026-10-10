/**
 * Receipts and GST invoices (ADM-03, PAY-05): the business details the
 * client enters in Settings, invoice numbers, the GST split and the amount
 * in words. Pure, so the arithmetic is unit-tested; invoices.ts issues them
 * and invoice-pdf.ts draws them.
 *
 * Until the client enters a GSTIN, every paid order gets a numbered payment
 * receipt. Once it is in, new ones are tax invoices: plan prices include GST,
 * which is split out of the amount paid. Students are consumers whose address
 * we don't hold, so the place of supply is the business's own state
 * (CGST + SGST, never IGST). Their CA should confirm the SAC code and rate.
 */
import { z } from "@/lib/zod";

export type BusinessDetails = {
  /** The name on the GST registration, or the trading name. */
  legalName: string;
  address: string;
  /** e.g. "Odisha" */
  state: string;
  /** 15 characters; empty until registered. */
  gstin: string;
  /** Services Accounting Code, 6 digits. */
  sac: string;
  /** Percent, prices include it. */
  gstRate: number;
  /** Up to 4 letters or digits, e.g. "CS" → CS/2627/000001 */
  invoicePrefix: string;
};

export const DEFAULT_BUSINESS: BusinessDetails = {
  legalName: "",
  address: "",
  state: "",
  gstin: "",
  sac: "",
  gstRate: 18,
  invoicePrefix: "CS",
};

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Reads the stored setting, falling back field by field. */
export function readBusiness(value: unknown): BusinessDetails {
  const v =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const text = (key: keyof BusinessDetails, max: number) =>
    typeof v[key] === "string" ? (v[key] as string).trim().slice(0, max) : "";
  const gstin = text("gstin", 15).toUpperCase();
  const sac = text("sac", 6);
  const prefix = text("invoicePrefix", 4).toUpperCase();
  const rate =
    typeof v.gstRate === "number" ? v.gstRate : DEFAULT_BUSINESS.gstRate;
  return {
    legalName: text("legalName", 120),
    address: text("address", 300),
    state: text("state", 60),
    gstin: GSTIN.test(gstin) ? gstin : "",
    sac: /^\d{6}$/.test(sac) ? sac : "",
    gstRate: Number.isInteger(rate) && rate >= 0 && rate <= 28 ? rate : 18,
    invoicePrefix: /^[A-Z0-9]{1,4}$/.test(prefix)
      ? prefix
      : DEFAULT_BUSINESS.invoicePrefix,
  };
}

export type BusinessFormErrors = Partial<Record<keyof BusinessDetails, string>>;

/** The Settings form: every field checked, with a message per field. */
export function parseBusinessForm(
  input: Record<string, string>,
):
  | { ok: true; values: BusinessDetails }
  | { ok: false; errors: BusinessFormErrors } {
  const errors: BusinessFormErrors = {};
  const get = (key: string) => (input[key] ?? "").trim();

  const legalName = get("legalName");
  if (legalName.length > 120) errors.legalName = "Up to 120 characters.";
  const address = get("address").replace(/\s*\n\s*/g, ", ");
  if (address.length > 300) errors.address = "Up to 300 characters.";
  const state = get("state");
  if (state.length > 60) errors.state = "Up to 60 characters.";

  const gstin = get("gstin").toUpperCase().replace(/\s/g, "");
  if (gstin && !GSTIN.test(gstin)) {
    errors.gstin = "A GSTIN is 15 characters, like 21ABCDE1234F1Z5.";
  }
  const sac = get("sac");
  if (sac && !/^\d{6}$/.test(sac)) errors.sac = "6 digits.";
  const rate = z.coerce
    .number()
    .int()
    .min(0)
    .max(28)
    .safeParse(get("gstRate") || "18");
  if (!rate.success) errors.gstRate = "A whole percentage from 0 to 28.";
  const invoicePrefix = (get("invoicePrefix") || "CS").toUpperCase();
  if (!/^[A-Z0-9]{1,4}$/.test(invoicePrefix)) {
    errors.invoicePrefix = "1 to 4 letters or digits.";
  }
  if (gstin) {
    // A tax invoice must carry these.
    if (!legalName) errors.legalName = "Needed with a GSTIN.";
    if (!address) errors.address = "Needed with a GSTIN.";
    if (!state) errors.state = "Needed with a GSTIN.";
    if (!sac) errors.sac = "Needed with a GSTIN: ask your CA.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    values: {
      legalName,
      address,
      state,
      gstin,
      sac,
      gstRate: rate.success ? rate.data : 18,
      invoicePrefix,
    },
  };
}

/** India's financial year (April to March) for a moment: "2026-27". */
export function financialYear(at: Date): string {
  const [year = 0, month = 0] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  })
    .format(at)
    .split("-")
    .map(Number);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/**
 * "CS", "2026-27", 45 → "CS/2627/000045": unique, in order within the
 * financial year, and at most 16 characters as GST rules require.
 */
export function invoiceNumber(
  prefix: string,
  year: string,
  serial: number,
): string {
  return `${prefix}/${year.slice(2, 4)}${year.slice(5, 7)}/${String(serial).padStart(6, "0")}`;
}

export type TaxSplit = {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
};

/** GST taken out of a price that includes it, split half and half. */
export function splitGst(amountPaise: number, ratePercent: number): TaxSplit {
  if (ratePercent <= 0) {
    return { taxablePaise: amountPaise, cgstPaise: 0, sgstPaise: 0 };
  }
  const taxablePaise = Math.round((amountPaise * 100) / (100 + ratePercent));
  const tax = amountPaise - taxablePaise;
  const cgstPaise = Math.floor(tax / 2);
  return { taxablePaise, cgstPaise, sgstPaise: tax - cgstPaise };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  const ones = n % 10;
  return `${TENS[Math.floor(n / 10)]}${ones ? `-${ONES[ones]}` : ""}`;
}

function belowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [
    hundreds ? `${ONES[hundreds]} Hundred` : "",
    rest ? belowHundred(rest) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Whole number in the Indian way: 1,25,000 → "One Lakh Twenty-Five Thousand". */
function indianWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${indianWords(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (rest) parts.push(belowThousand(rest));
  return parts.join(" ");
}

/** 499900 → "Rupees Four Thousand Nine Hundred Ninety-Nine Only". */
export function amountInWords(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return `Rupees ${indianWords(rupees)}${rest ? ` and ${belowHundred(rest)} Paise` : ""} Only`;
}

/** ₹ with Indian grouping and paise when there are any: "₹4,236.44". */
export function formatPaise(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
