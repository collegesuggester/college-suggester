import "server-only";

import { cache } from "react";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { paginate, type Page } from "@/lib/catalogue/university-list";

import type { ExportLead } from "./lead-export";
import { leadSearchWhere } from "./lead-search";
import type { LeadStatus } from "./lead-status";

/**
 * Reading leads for the admin panel (ADM-04, LEAD-06).
 *
 * The counsellor's working list: newest first, because a lead that came in an
 * hour ago is the one worth calling. Filters live in the address bar so a
 * particular view — "new leads from Instagram" — can be bookmarked and shared
 * between the people working them.
 */

/** "unassigned", or a partner's user id. */
export type AssigneeFilter = "unassigned" | (string & {});

export type LeadFilters = {
  q: string;
  status: LeadStatus | null;
  assignee: AssigneeFilter | null;
  /** The archived leads instead of the working list. */
  archived?: boolean;
  page: number;
};

export type LeadRow = {
  code: string;
  name: string;
  phone: string | null;
  status: LeadStatus;
  sourceChannel: string;
  course: string | null;
  enquiryCount: number;
  createdAt: Date;
  lastEnquiredAt: Date;
  nextFollowUpAt: Date | null;
  assignedPartnerName: string | null;
  /** PT-012, to link to the partner's page. */
  assignedPartnerCode: string | null;
  /** A suspended partner's leads need moving; the inbox flags them. */
  assignedPartnerSuspended: boolean;
  /** The student signed up and verified this number by OTP (LEAD-07). */
  phoneVerified: boolean;
};

const PAGE_SIZE = 25;
/** The working list; older leads are reached by filtering, not by scrolling. */
const MAX_ROWS = 1000;

function whereFrom(filters: LeadFilters): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {
    archivedAt: filters.archived ? { not: null } : null,
  };

  if (filters.status) where.status = filters.status;

  if (filters.assignee === "unassigned") {
    where.assignedPartnerId = null;
  } else if (filters.assignee) {
    where.assignedPartnerId = filters.assignee;
  }

  // A counsellor pastes a number, a name, an email or the code from an alert;
  // lead-search works out which, and searches only the columns that fit.
  const search = leadSearchWhere(filters.q);
  if (search) where.AND = [search];

  return where;
}

export const listLeads = cache(
  async (filters: LeadFilters): Promise<Page<LeadRow>> => {
    const rows = await db.lead.findMany({
      where: whereFrom(filters),
      orderBy: { createdAt: "desc" },
      take: MAX_ROWS,
      select: {
        code: true,
        name: true,
        phone: true,
        status: true,
        sourceChannel: true,
        phoneVerified: true,
        enquiryCount: true,
        createdAt: true,
        lastEnquiredAt: true,
        nextFollowUpAt: true,
        preferredCourseText: true,
        preferredCourse: {
          select: {
            translations: { where: { locale: "en" }, select: { name: true } },
          },
        },
        assignedPartner: {
          select: {
            name: true,
            status: true,
            partnerProfile: { select: { code: true } },
          },
        },
      },
    });

    const leads: LeadRow[] = rows.map((lead) => ({
      code: lead.code,
      name: lead.name,
      phone: lead.phone,
      status: lead.status,
      sourceChannel: lead.sourceChannel,
      course:
        lead.preferredCourse?.translations[0]?.name ?? lead.preferredCourseText,
      enquiryCount: lead.enquiryCount,
      createdAt: lead.createdAt,
      lastEnquiredAt: lead.lastEnquiredAt,
      nextFollowUpAt: lead.nextFollowUpAt,
      assignedPartnerName: lead.assignedPartner?.name ?? null,
      assignedPartnerCode: lead.assignedPartner?.partnerProfile?.code ?? null,
      assignedPartnerSuspended:
        lead.assignedPartner !== null &&
        lead.assignedPartner.status !== "active",
      phoneVerified: lead.phoneVerified,
    }));

    return paginate(leads, filters.page, PAGE_SIZE);
  },
);

/** The most one export holds: past this, narrow the filters. */
export const MAX_EXPORT_ROWS = 5000;

/** Everything an export needs for the leads a filter matches, newest first. */
export async function listLeadsForExport(
  filters: LeadFilters,
): Promise<ExportLead[]> {
  const rows = await db.lead.findMany({
    where: whereFrom(filters),
    orderBy: { createdAt: "desc" },
    take: MAX_EXPORT_ROWS,
    select: {
      code: true,
      createdAt: true,
      name: true,
      phone: true,
      whatsappPhone: true,
      email: true,
      classQualification: true,
      preferredCourseText: true,
      preferredCourse: {
        select: {
          translations: { where: { locale: "en" }, select: { name: true } },
        },
      },
      percentage: true,
      entranceExam: true,
      preferredCityText: true,
      budgetMin: true,
      budgetMax: true,
      status: true,
      sourceChannel: true,
      campaign: true,
      origin: true,
      assignedPartner: {
        select: {
          name: true,
          partnerProfile: { select: { code: true } },
        },
      },
      enquiryCount: true,
      lastEnquiredAt: true,
      nextFollowUpAt: true,
      lastRemark: true,
      phoneVerified: true,
    },
  });

  return rows.map((lead) => ({
    code: lead.code,
    createdAt: lead.createdAt,
    name: lead.name,
    phone: lead.phone,
    whatsappPhone: lead.whatsappPhone,
    email: lead.email,
    classQualification: lead.classQualification,
    course:
      lead.preferredCourse?.translations[0]?.name ?? lead.preferredCourseText,
    percentage: lead.percentage === null ? null : Number(lead.percentage),
    entranceExam: lead.entranceExam,
    city: lead.preferredCityText,
    budgetMin: lead.budgetMin,
    budgetMax: lead.budgetMax,
    status: lead.status,
    sourceChannel: lead.sourceChannel,
    campaign: lead.campaign,
    origin: lead.origin,
    partnerCode: lead.assignedPartner?.partnerProfile?.code ?? null,
    partnerName: lead.assignedPartner?.name ?? null,
    enquiryCount: lead.enquiryCount,
    lastEnquiredAt: lead.lastEnquiredAt,
    nextFollowUpAt: lead.nextFollowUpAt,
    lastRemark: lead.lastRemark,
    phoneVerified: lead.phoneVerified,
  }));
}

export type LeadDetail = LeadRow & {
  archived: boolean;
  anonymised: boolean;
  /** A partner holds it now or has held it: it can then never be deleted. */
  everAssigned: boolean;
  whatsappPhone: string | null;
  email: string | null;
  classQualification: string | null;
  city: string | null;
  state: string | null;
  percentage: number | null;
  budgetMin: number | null;
  budgetMax: number | null;
  entranceExam: string | null;
  /** What the student added in My profile (lib/students/academics.ts). */
  class10Percentage: number | null;
  class12Stream: string | null;
  class12Board: string | null;
  passingYear: number | null;
  entranceRank: number | null;
  locale: string;
  origin: string;
  firstSourcePage: string | null;
  campaign: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  referrer: string | null;
  lastRemark: string | null;
  consentText: string;
  consentAt: Date;
  enquiries: {
    id: string;
    formType: string;
    occurredAt: Date;
    sourcePage: string | null;
    payload: unknown;
  }[];
  activities: {
    id: string;
    type: string;
    note: string | null;
    fromStatus: string | null;
    toStatus: string | null;
    actorName: string | null;
    createdAt: Date;
  }[];
};

/** One lead, with everything a counsellor needs before picking up the phone. */
export const getLeadForAdmin = cache(
  async (code: string): Promise<LeadDetail | null> => {
    const lead = await db.lead.findUnique({
      where: { code },
      select: {
        code: true,
        name: true,
        phone: true,
        whatsappPhone: true,
        email: true,
        status: true,
        sourceChannel: true,
        origin: true,
        phoneVerified: true,
        enquiryCount: true,
        createdAt: true,
        lastEnquiredAt: true,
        nextFollowUpAt: true,
        lastRemark: true,
        classQualification: true,
        preferredCityText: true,
        percentage: true,
        budgetMin: true,
        budgetMax: true,
        entranceExam: true,
        class10Percentage: true,
        class12Stream: true,
        class12Board: true,
        passingYear: true,
        entranceRank: true,
        locale: true,
        firstSourcePage: true,
        campaign: true,
        utmSource: true,
        utmMedium: true,
        referrer: true,
        consentAt: true,
        archivedAt: true,
        anonymisedAt: true,
        assignedPartnerId: true,
        _count: { select: { assignments: true } },
        preferredCourseText: true,
        preferredCourse: {
          select: {
            translations: { where: { locale: "en" }, select: { name: true } },
          },
        },
        preferredState: { select: { nameI18n: true } },
        assignedPartner: {
          select: {
            name: true,
            status: true,
            partnerProfile: { select: { code: true } },
          },
        },
        consentText: { select: { text: true } },
        enquiries: {
          orderBy: { occurredAt: "desc" },
          select: {
            id: true,
            formType: true,
            occurredAt: true,
            sourcePage: true,
            payload: true,
          },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            type: true,
            note: true,
            fromStatus: true,
            toStatus: true,
            createdAt: true,
            actor: { select: { name: true } },
          },
        },
      },
    });

    if (!lead) return null;

    const state = lead.preferredState?.nameI18n;
    const stateName =
      state && typeof state === "object" && "en" in state
        ? String((state as Record<string, unknown>).en)
        : null;

    return {
      archived: lead.archivedAt !== null,
      anonymised: lead.anonymisedAt !== null,
      everAssigned:
        lead.assignedPartnerId !== null || lead._count.assignments > 0,
      code: lead.code,
      name: lead.name,
      phone: lead.phone,
      whatsappPhone: lead.whatsappPhone,
      email: lead.email,
      status: lead.status,
      sourceChannel: lead.sourceChannel,
      origin: lead.origin,
      course:
        lead.preferredCourse?.translations[0]?.name ?? lead.preferredCourseText,
      classQualification: lead.classQualification,
      city: lead.preferredCityText,
      state: stateName,
      percentage: lead.percentage === null ? null : Number(lead.percentage),
      budgetMin: lead.budgetMin,
      budgetMax: lead.budgetMax,
      entranceExam: lead.entranceExam,
      class10Percentage:
        lead.class10Percentage === null ? null : Number(lead.class10Percentage),
      class12Stream: lead.class12Stream,
      class12Board: lead.class12Board,
      passingYear: lead.passingYear,
      entranceRank: lead.entranceRank,
      locale: lead.locale,
      enquiryCount: lead.enquiryCount,
      createdAt: lead.createdAt,
      lastEnquiredAt: lead.lastEnquiredAt,
      nextFollowUpAt: lead.nextFollowUpAt,
      lastRemark: lead.lastRemark,
      firstSourcePage: lead.firstSourcePage,
      campaign: lead.campaign,
      utmSource: lead.utmSource,
      utmMedium: lead.utmMedium,
      referrer: lead.referrer,
      assignedPartnerName: lead.assignedPartner?.name ?? null,
      assignedPartnerCode: lead.assignedPartner?.partnerProfile?.code ?? null,
      assignedPartnerSuspended:
        lead.assignedPartner !== null &&
        lead.assignedPartner.status !== "active",
      phoneVerified: lead.phoneVerified,
      consentText: lead.consentText.text,
      consentAt: lead.consentAt,
      enquiries: lead.enquiries,
      activities: lead.activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        note: activity.note,
        fromStatus: activity.fromStatus,
        toStatus: activity.toStatus,
        actorName: activity.actor?.name ?? null,
        createdAt: activity.createdAt,
      })),
    };
  },
);

/** Counts for the status tabs, so a counsellor sees the shape of the day. */
export const countLeadsByStatus = cache(
  async (): Promise<Record<string, number>> => {
    const counts = await db.lead.groupBy({
      by: ["status"],
      where: { archivedAt: null },
      _count: { _all: true },
    });

    const result: Record<string, number> = {};
    for (const row of counts) result[row.status] = row._count._all;
    return result;
  },
);

/** How many leads nobody is working yet — the number an admin clears first. */
export const countUnassignedLeads = cache(async (): Promise<number> => {
  return db.lead.count({
    where: { archivedAt: null, assignedPartnerId: null },
  });
});
