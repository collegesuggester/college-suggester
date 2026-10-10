import { describe, expect, it } from "vitest";

import {
  amountInWords,
  DEFAULT_BUSINESS,
  financialYear,
  formatPaise,
  invoiceNumber,
  parseBusinessForm,
  readBusiness,
  splitGst,
} from "./invoice-rules";

describe("financialYear", () => {
  it("runs April to March, in India time", () => {
    expect(financialYear(new Date("2026-10-07T10:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2027-03-31T18:00:00Z"))).toBe("2026-27");
    // 31 March 19:00 UTC is already 1 April in India.
    expect(financialYear(new Date("2027-03-31T19:00:00Z"))).toBe("2027-28");
    expect(financialYear(new Date("2099-12-01T00:00:00Z"))).toBe("2099-00");
  });
});

describe("invoiceNumber", () => {
  it("is short enough for GST (16 characters at most)", () => {
    expect(invoiceNumber("CS", "2026-27", 45)).toBe("CS/2627/000045");
    expect(invoiceNumber("ABCD", "2026-27", 999_999)).toHaveLength(16);
  });
});

describe("splitGst", () => {
  it("takes 18% GST out of a price that includes it", () => {
    expect(splitGst(500_000, 18)).toEqual({
      taxablePaise: 423_729,
      cgstPaise: 38_135,
      sgstPaise: 38_136,
    });
  });

  it("always adds back up to the amount paid", () => {
    for (const amount of [1, 99, 499_900, 1_234_567]) {
      for (const rate of [5, 12, 18, 28]) {
        const split = splitGst(amount, rate);
        expect(split.taxablePaise + split.cgstPaise + split.sgstPaise).toBe(
          amount,
        );
      }
    }
  });

  it("charges nothing at 0%", () => {
    expect(splitGst(500_000, 0)).toEqual({
      taxablePaise: 500_000,
      cgstPaise: 0,
      sgstPaise: 0,
    });
  });
});

describe("amountInWords", () => {
  it("writes rupees the Indian way", () => {
    expect(amountInWords(500_000)).toBe("Rupees Five Thousand Only");
    expect(amountInWords(499_900)).toBe(
      "Rupees Four Thousand Nine Hundred Ninety-Nine Only",
    );
    expect(amountInWords(12_500_000)).toBe(
      "Rupees One Lakh Twenty-Five Thousand Only",
    );
    expect(amountInWords(1_000_000_000)).toBe("Rupees One Crore Only");
    expect(amountInWords(423_729)).toBe(
      "Rupees Four Thousand Two Hundred Thirty-Seven and Twenty-Nine Paise Only",
    );
  });
});

describe("formatPaise", () => {
  it("shows paise only when there are some", () => {
    expect(formatPaise(500_000)).toBe("₹5,000");
    expect(formatPaise(423_729)).toBe("₹4,237.29");
    expect(formatPaise(1_250_000_000)).toBe("₹1,25,00,000");
  });
});

describe("the business details", () => {
  const form = {
    legalName: "College Suggester Pvt Ltd",
    address: "Plot 12, Saheed Nagar\nBhubaneswar 751007",
    state: "Odisha",
    gstin: "21abcde1234f1z5",
    sac: "999293",
    gstRate: "18",
    invoicePrefix: "cs",
  };

  it("takes a full GST registration", () => {
    expect(parseBusinessForm(form)).toEqual({
      ok: true,
      values: {
        legalName: "College Suggester Pvt Ltd",
        address: "Plot 12, Saheed Nagar, Bhubaneswar 751007",
        state: "Odisha",
        gstin: "21ABCDE1234F1Z5",
        sac: "999293",
        gstRate: 18,
        invoicePrefix: "CS",
      },
    });
  });

  it("can be left empty: receipts until there is a GSTIN", () => {
    expect(parseBusinessForm({})).toEqual({
      ok: true,
      values: DEFAULT_BUSINESS,
    });
  });

  it("checks the GSTIN, and asks for what a tax invoice needs", () => {
    const result = parseBusinessForm({ gstin: "21ABCDE1234F1Z5" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual([
        "address",
        "legalName",
        "sac",
        "state",
      ]);
    }
    expect(parseBusinessForm({ ...form, gstin: "NOT-A-GSTIN" })).toMatchObject({
      ok: false,
      errors: { gstin: expect.any(String) },
    });
    expect(
      parseBusinessForm({ ...form, gstRate: "40", invoicePrefix: "TOO-LONG" }),
    ).toMatchObject({
      ok: false,
      errors: {
        gstRate: expect.any(String),
        invoicePrefix: expect.any(String),
      },
    });
  });

  it("reads a damaged setting as empty rather than failing", () => {
    expect(readBusiness(null)).toEqual(DEFAULT_BUSINESS);
    expect(readBusiness({ gstin: "bad", gstRate: 99, sac: "12" })).toEqual(
      DEFAULT_BUSINESS,
    );
  });
});
