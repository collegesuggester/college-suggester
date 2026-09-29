import { describe, expect, it } from "vitest";

import {
  admissionCycle,
  formatFee,
  formatFeeRange,
  formatLocation,
  formatPackage,
  formatPercent,
  formatRupees,
  localizedName,
  universityInitials,
} from "./format";

describe("universityInitials", () => {
  it("takes the first two main words, skipping small ones", () => {
    expect(
      universityInitials("Kalinga Institute of Industrial Technology"),
    ).toBe("KI");
    expect(universityInitials("PES University")).toBe("PU");
    expect(
      universityInitials("Birla Institute of Technology and Science, Pilani"),
    ).toBe("BI");
    expect(universityInitials("Siksha 'O' Anusandhan")).toBe("SA");
  });

  it("copes with one word or an unusual name", () => {
    expect(universityInitials("Amity")).toBe("A");
    expect(universityInitials("  xyz college")).toBe("x");
  });
});

describe("formatRupees", () => {
  it("groups digits the Indian way", () => {
    expect(formatRupees(120000)).toBe("₹1,20,000");
    expect(formatRupees(8500)).toBe("₹8,500");
  });

  it("rounds to whole rupees", () => {
    expect(formatRupees(8500.6)).toBe("₹8,501");
  });
});

describe("formatFee", () => {
  it("keeps amounts below a lakh exact, where the difference matters", () => {
    expect(formatFee(85000)).toBe("₹85,000");
  });

  it("uses lakh above a lakh", () => {
    expect(formatFee(120000)).toBe("₹1.2 L");
    expect(formatFee(300000)).toBe("₹3 L");
  });

  it("uses crore above a crore", () => {
    expect(formatFee(15000000)).toBe("₹1.5 Cr");
  });

  it("returns nothing for a value that can't be money", () => {
    expect(formatFee(-1)).toBe("");
    expect(formatFee(Number.NaN)).toBe("");
  });

  it("shows a genuinely free course as zero, not as blank", () => {
    expect(formatFee(0)).toBe("₹0");
  });
});

describe("formatFeeRange", () => {
  it("shows the cheapest and dearest course", () => {
    expect(formatFeeRange(120000, 400000)).toBe("₹1.2 L – ₹4 L");
  });

  it("shows one figure when they are the same", () => {
    expect(formatFeeRange(300000, 300000)).toBe("₹3 L");
  });

  it("copes when only one end is known", () => {
    expect(formatFeeRange(300000, null)).toBe("₹3 L");
    expect(formatFeeRange(null, 300000)).toBe("₹3 L");
  });

  it("returns null when no fee is known, so the card leaves the line out", () => {
    expect(formatFeeRange(null, null)).toBeNull();
    expect(formatFeeRange(undefined, undefined)).toBeNull();
  });
});

describe("formatPackage", () => {
  it("writes packages as lakh per annum", () => {
    expect(formatPackage(12.5)).toBe("₹12.5 LPA");
    expect(formatPackage(6)).toBe("₹6 LPA");
  });

  it("returns null when there is no figure to show", () => {
    expect(formatPackage(null)).toBeNull();
    expect(formatPackage(0)).toBeNull();
  });
});

describe("formatPercent", () => {
  it("keeps whole numbers whole", () => {
    expect(formatPercent(92)).toBe("92%");
    expect(formatPercent(87.5)).toBe("87.5%");
  });

  it("returns null when unknown", () => {
    expect(formatPercent(null)).toBeNull();
    expect(formatPercent(undefined)).toBeNull();
  });
});

describe("localizedName", () => {
  it("uses the visitor's language", () => {
    expect(localizedName({ en: "Odisha", hi: "ओडिशा" }, "hi")).toBe("ओडिशा");
  });

  it("falls back to English while a language is untranslated (I18N-06)", () => {
    expect(localizedName({ en: "Odisha" }, "bn")).toBe("Odisha");
  });

  it("ignores a blank translation", () => {
    expect(localizedName({ en: "Odisha", hi: "   " }, "hi")).toBe("Odisha");
  });

  it("accepts a plain string", () => {
    expect(localizedName("Odisha", "hi")).toBe("Odisha");
  });

  it.each([null, undefined, 42, [], {}, { hi: "ओडिशा" }])(
    "returns an empty string for %s rather than throwing",
    (value) => {
      expect(localizedName(value, "en")).toBe("");
    },
  );
});

describe("formatLocation", () => {
  it("reads city then state", () => {
    expect(formatLocation("Bhubaneswar", "Odisha")).toBe("Bhubaneswar, Odisha");
  });

  it("drops whichever part is missing", () => {
    expect(formatLocation("Bhubaneswar", null)).toBe("Bhubaneswar");
    expect(formatLocation("", "Odisha")).toBe("Odisha");
    expect(formatLocation(null, null)).toBe("");
  });
});

describe("admissionCycle", () => {
  it("writes the cycle the way colleges do", () => {
    expect(admissionCycle(2026)).toBe("2026-27");
    expect(admissionCycle(2029)).toBe("2029-30");
    expect(admissionCycle(2099)).toBe("2099-00");
  });
});
