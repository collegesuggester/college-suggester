import type { UniversityField } from "./university-schema";

/**
 * A saved university, turned back into the text the editor form shows.
 * The reverse of parseUniversity: lists become one item per line, dates
 * become "2026-09-18", numbers lose nothing. Pure, so it's unit-tested —
 * a field that doesn't round-trip would be silently wiped on the next save.
 */

type Numberish = number | { toString(): string } | null;

export type SavedUniversity = {
  name: string;
  /** The brand this campus belongs to, if any. */
  groupName?: string | null;
  shortName: string | null;
  slug: string;
  type: string;
  establishedYear: number | null;
  stateSlug: string;
  cityName: string;
  address: string | null;
  pincode: string | null;
  websiteUrl: string;
  approvals: string[];
  naacGrade: string | null;
  nirfRank: number | null;
  nirfCategory: string | null;
  nirfYear: number | null;
  campusAcres: Numberish;
  hostel: string | null;
  hostelFeeMin: number | null;
  hostelFeeMax: number | null;
  admissionStatus: string | null;
  placementYear: number | null;
  placementPercent: Numberish;
  placementLevel: number | null;
  highestPackageLpa: Numberish;
  averagePackageLpa: Numberish;
  medianPackageLpa: Numberish;
  topRecruiters: string[];
  withoutDonationClaim: boolean;
  claimProofUrl: string | null;
  dataSourceUrls: string[];
  lastVerifiedOn: Date | null;
  verifiedBy: string | null;
  adminNotes: string | null;
  english: {
    overviewShort: string | null;
    about: string | null;
    highlights: string[];
    facilities: string[];
    admissionProcess: string | null;
    otherRankings: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
  } | null;
};

export const EMPTY_UNIVERSITY_FORM: Record<UniversityField, string> = {
  name: "",
  campusGroup: "",
  shortName: "",
  slug: "",
  type: "",
  establishedYear: "",
  stateSlug: "",
  city: "",
  address: "",
  pincode: "",
  websiteUrl: "",
  approvals: "",
  naacGrade: "",
  nirfRank: "",
  nirfCategory: "",
  nirfYear: "",
  campusAcres: "",
  hostel: "",
  hostelFeeMin: "",
  hostelFeeMax: "",
  admissionStatus: "",
  placementYear: "",
  placementPercent: "",
  placementLevel: "",
  highestPackageLpa: "",
  averagePackageLpa: "",
  medianPackageLpa: "",
  topRecruiters: "",
  withoutDonationClaim: "",
  claimProofUrl: "",
  dataSourceUrls: "",
  lastVerifiedOn: "",
  verifiedBy: "",
  adminNotes: "",
  overviewShort: "",
  about: "",
  highlights: "",
  facilities: "",
  admissionProcess: "",
  otherRankings: "",
  seoTitle: "",
  seoDescription: "",
};

const text = (value: string | null | undefined) => value ?? "";
const number = (value: Numberish | undefined) =>
  value === null || value === undefined ? "" : String(Number(value.toString()));
const list = (value: string[] | undefined) => (value ?? []).join("\n");

export function universityFormValues(
  university: SavedUniversity,
): Record<UniversityField, string> {
  const english = university.english;
  return {
    name: university.name,
    campusGroup: text(university.groupName),
    shortName: text(university.shortName),
    slug: university.slug,
    type: university.type,
    establishedYear: number(university.establishedYear),
    stateSlug: university.stateSlug,
    city: university.cityName,
    address: text(university.address),
    pincode: text(university.pincode),
    websiteUrl: university.websiteUrl,
    approvals: list(university.approvals),
    naacGrade: text(university.naacGrade),
    nirfRank: number(university.nirfRank),
    nirfCategory: text(university.nirfCategory),
    nirfYear: number(university.nirfYear),
    campusAcres: number(university.campusAcres),
    hostel: text(university.hostel),
    hostelFeeMin: number(university.hostelFeeMin),
    hostelFeeMax: number(university.hostelFeeMax),
    admissionStatus: text(university.admissionStatus),
    placementYear: number(university.placementYear),
    placementPercent: number(university.placementPercent),
    placementLevel: number(university.placementLevel),
    highestPackageLpa: number(university.highestPackageLpa),
    averagePackageLpa: number(university.averagePackageLpa),
    medianPackageLpa: number(university.medianPackageLpa),
    topRecruiters: list(university.topRecruiters),
    withoutDonationClaim: university.withoutDonationClaim ? "on" : "",
    claimProofUrl: text(university.claimProofUrl),
    dataSourceUrls: list(university.dataSourceUrls),
    // Stored as a date at midnight UTC; the calendar date is what matters.
    lastVerifiedOn: university.lastVerifiedOn
      ? university.lastVerifiedOn.toISOString().slice(0, 10)
      : "",
    verifiedBy: text(university.verifiedBy),
    adminNotes: text(university.adminNotes),
    overviewShort: text(english?.overviewShort),
    about: text(english?.about),
    highlights: list(english?.highlights),
    facilities: list(english?.facilities),
    admissionProcess: text(english?.admissionProcess),
    otherRankings: text(english?.otherRankings),
    seoTitle: text(english?.seoTitle),
    seoDescription: text(english?.seoDescription),
  };
}
