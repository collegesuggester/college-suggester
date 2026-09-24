import { describe, expect, it } from "vitest";

import {
  EMPTY_UNIVERSITY_FORM,
  type SavedUniversity,
  universityFormValues,
} from "./university-form-values";
import { parseUniversity } from "./university-schema";

const saved: SavedUniversity = {
  name: "Kalinga Institute of Industrial Technology",
  shortName: "KIIT",
  slug: "kiit-bhubaneswar",
  type: "deemed",
  establishedYear: 1992,
  stateSlug: "odisha",
  cityName: "Bhubaneswar",
  address: "Patia",
  pincode: "751024",
  websiteUrl: "https://kiit.ac.in",
  approvals: ["UGC", "AICTE"],
  naacGrade: "a_plus_plus",
  nirfRank: 16,
  nirfCategory: "Engineering",
  nirfYear: 2025,
  // Prisma's Decimal: an object with toString().
  campusAcres: { toString: () => "25.50" },
  hostel: "both",
  hostelFeeMin: 80000,
  hostelFeeMax: 120000,
  admissionStatus: "open",
  placementYear: 2025,
  placementLevel: 4,
  placementPercent: { toString: () => "92.40" },
  highestPackageLpa: { toString: () => "62.00" },
  averagePackageLpa: null,
  medianPackageLpa: null,
  topRecruiters: ["Infosys", "TCS"],
  withoutDonationClaim: true,
  claimProofUrl: "https://kiit.ac.in/notice.pdf",
  dataSourceUrls: ["https://kiit.ac.in", "https://www.nirfindia.org"],
  lastVerifiedOn: new Date("2026-09-01T00:00:00Z"),
  verifiedBy: "Asha",
  adminNotes: "Called admissions office.",
  english: {
    overviewShort: "A deemed university in Bhubaneswar.",
    about: "About KIIT.",
    highlights: ["Big campus"],
    facilities: ["Library", "Gym"],
    admissionProcess: "KIITEE.",
    otherRankings: null,
    seoTitle: null,
    seoDescription: null,
  },
};

describe("universityFormValues", () => {
  it("shows lists one per line", () => {
    const values = universityFormValues(saved);
    expect(values.approvals).toBe("UGC\nAICTE");
    expect(values.facilities).toBe("Library\nGym");
  });

  it("shows decimals without trailing zeros", () => {
    const values = universityFormValues(saved);
    expect(values.campusAcres).toBe("25.5");
    expect(values.placementPercent).toBe("92.4");
    expect(values.highestPackageLpa).toBe("62");
  });

  it("shows the verification date as the calendar day", () => {
    expect(universityFormValues(saved).lastVerifiedOn).toBe("2026-09-01");
  });

  it("shows empty fields as blank, never as 'null'", () => {
    const values = universityFormValues({ ...saved, english: null });
    expect(values.averagePackageLpa).toBe("");
    expect(values.about).toBe("");
    expect(Object.values(values)).not.toContain("null");
  });

  it("round-trips: saving the form unchanged keeps every value", () => {
    const parsed = parseUniversity(universityFormValues(saved));
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
    const values = parsed.values;

    expect(values.slug).toBe("kiit-bhubaneswar");
    expect(values.campusAcres).toBe(25.5);
    expect(values.approvals).toEqual(["UGC", "AICTE"]);
    expect(values.withoutDonationClaim).toBe(true);
    expect(values.lastVerifiedOn).toBe("2026-09-01");
    expect(values.dataSourceUrls).toEqual(saved.dataSourceUrls);
    expect(values.highlights).toEqual(["Big campus"]);
  });

  it("covers every field of the form", () => {
    expect(Object.keys(universityFormValues(saved)).sort()).toEqual(
      Object.keys(EMPTY_UNIVERSITY_FORM).sort(),
    );
  });
});
