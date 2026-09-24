import type { UniversityCourseValues } from "./university-course-schema";
import type { UniversityValues } from "./university-schema";

/**
 * Checked form values → database fields, shared by the admin forms and the
 * spreadsheet import, so a university saved either way is stored the same.
 * Pure. Dates arrive as "2026-09-18" and are stored as that calendar day.
 */

function day(value: string | null) {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}

export function universityRecord(values: UniversityValues) {
  return {
    name: values.name,
    shortName: values.shortName,
    type: values.type,
    establishedYear: values.establishedYear,
    address: values.address,
    pincode: values.pincode,
    websiteUrl: values.websiteUrl,
    approvals: values.approvals,
    naacGrade: values.naacGrade,
    nirfRank: values.nirfRank,
    nirfCategory: values.nirfCategory,
    nirfYear: values.nirfYear,
    campusAcres: values.campusAcres,
    hostel: values.hostel,
    hostelFeeMin: values.hostelFeeMin,
    hostelFeeMax: values.hostelFeeMax,
    admissionStatus: values.admissionStatus,
    placementYear: values.placementYear,
    placementPercent: values.placementPercent,
    placementLevel: values.placementLevel,
    highestPackageLpa: values.highestPackageLpa,
    averagePackageLpa: values.averagePackageLpa,
    medianPackageLpa: values.medianPackageLpa,
    topRecruiters: values.topRecruiters,
    withoutDonationClaim: values.withoutDonationClaim,
    claimProofUrl: values.claimProofUrl,
    dataSourceUrls: values.dataSourceUrls,
    lastVerifiedOn: day(values.lastVerifiedOn),
    verifiedBy: values.verifiedBy,
    adminNotes: values.adminNotes,
  };
}

export function universityEnglishText(values: UniversityValues) {
  return {
    overviewShort: values.overviewShort,
    about: values.about,
    highlights: values.highlights,
    facilities: values.facilities,
    admissionProcess: values.admissionProcess,
    otherRankings: values.otherRankings,
    seoTitle: values.seoTitle,
    seoDescription: values.seoDescription,
    translationStatus: "reviewed" as const,
  };
}

export function courseRecord(values: UniversityCourseValues, courseId: string) {
  return {
    courseId,
    specialisation: values.specialisation,
    durationYears: values.durationYears,
    mode: values.mode,
    totalFee: values.totalFee,
    totalFeeMax: values.totalFeeMax,
    feeIsStartingFrom: values.feeIsStartingFrom,
    feePerYear: values.feePerYear,
    applicationFee: values.applicationFee,
    minPercentGeneral: values.minPercentGeneral,
    minPercentReserved: values.minPercentReserved,
    requiredSubjects: values.requiredSubjects,
    directAdmission: values.directAdmission,
    seats: values.seats,
    admissionStatus: values.admissionStatus,
    applicationLastDate: day(values.applicationLastDate),
    placementPercent: values.placementPercent,
    averagePackageLpa: values.averagePackageLpa,
    isPopular: values.isPopular,
    dataSourceUrl: values.dataSourceUrl,
    lastVerifiedOn: day(values.lastVerifiedOn),
  };
}

export function courseEnglishText(values: UniversityCourseValues) {
  return {
    eligibilityText: values.eligibilityText,
    feeNotes: values.feeNotes,
  };
}
