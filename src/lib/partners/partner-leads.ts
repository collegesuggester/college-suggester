import "server-only";

import { cache } from "react";

import { maskPhone } from "@/lib/contact";
import { db } from "@/lib/db";
import type { LeadStatus } from "@/lib/leads/lead-status";
import { SOLD_STATUSES } from "@/lib/payments/refund-rules";
import { readPlanSnapshot } from "@/lib/payments/rules";
import { academicsLine, readAcademics } from "@/lib/students/academics";

import { sortSheet } from "./sheet-order";

/**
 * A partner's Lead Sheet (PRT-07…12, 14, 16).
 *
 * One simple list — the client was clear that tabs confused counsellors —
 * with the leads that need attention first: new ones they haven't opened,
 * then whoever is due a call soonest.
 *
 * Only ever the partner's own leads: the query is scoped here, not in the
 * page, so no screen built later can forget to.
 */

export type SheetRow = {
  code: string;
  name: string;
  /** Full number for students the partner added; masked for the client's. */
  phoneLabel: string | null;
  /** True when the partner added this student themselves (PRT-15). */
  ownStudent: boolean;
  isNew: boolean;
  /** The student signed up and verified this number by OTP (LEAD-07). */
  phoneVerified: boolean;
  /**
   * The plan the student has paid for, newest first (PAY). The name only:
   * what the client charged stays between the client and the student.
   */
  paidPlan: {
    name: string;
    dedicatedMentor: boolean;
    /** Paid through this partner's link, or credited to them offline. */
    yourSale: boolean;
  } | null;
  status: LeadStatus;
  course: string | null;
  city: string | null;
  percentage: number | null;
  /** "10th 82% · 12th 78% · Science (PCM), CBSE, 2026 · JEE Main rank …" */
  academics: string;
  nextFollowUpAt: Date | null;
  lastRemark: string | null;
  enquiryCount: number;
  assignedAt: Date | null;
};

function paidPlanOf(
  snapshot: unknown,
  yourSale: boolean,
): SheetRow["paidPlan"] {
  if (snapshot === undefined) return null;
  const plan = readPlanSnapshot(snapshot);
  return plan
    ? {
        name: plan.name,
        dedicatedMentor: plan.includesDedicatedMentor,
        yourSale,
      }
    : null;
}

export const listPartnerLeads = cache(
  async (partnerId: string): Promise<SheetRow[]> => {
    const leads = await db.lead.findMany({
      where: { assignedPartnerId: partnerId, archivedAt: null },
      take: 1000,
      select: {
        code: true,
        name: true,
        phone: true,
        addedByUserId: true,
        partnerSeenAt: true,
        phoneVerified: true,
        orders: {
          where: { status: { in: [...SOLD_STATUSES] } },
          orderBy: { paidAt: "desc" },
          take: 1,
          select: { planSnapshot: true, creditedPartnerId: true },
        },
        status: true,
        preferredCourseText: true,
        preferredCourse: {
          select: {
            translations: { where: { locale: "en" }, select: { name: true } },
          },
        },
        preferredCityText: true,
        percentage: true,
        classQualification: true,
        entranceExam: true,
        class10Percentage: true,
        class12Stream: true,
        class12Board: true,
        passingYear: true,
        entranceRank: true,
        nextFollowUpAt: true,
        lastRemark: true,
        enquiryCount: true,
        assignedAt: true,
      },
    });

    const rows: SheetRow[] = leads.map((lead) => {
      const ownStudent = lead.addedByUserId === partnerId;
      return {
        code: lead.code,
        name: lead.name,
        phoneLabel: ownStudent
          ? lead.phone && `+${lead.phone.slice(0, 2)} ${lead.phone.slice(2)}`
          : maskPhone(lead.phone),
        ownStudent,
        isNew: lead.partnerSeenAt === null,
        phoneVerified: lead.phoneVerified,
        paidPlan: paidPlanOf(
          lead.orders[0]?.planSnapshot,
          lead.orders[0]?.creditedPartnerId === partnerId,
        ),
        status: lead.status,
        course:
          lead.preferredCourse?.translations[0]?.name ??
          lead.preferredCourseText,
        city: lead.preferredCityText,
        percentage: lead.percentage === null ? null : Number(lead.percentage),
        academics: academicsLine(readAcademics(lead)),
        nextFollowUpAt: lead.nextFollowUpAt,
        lastRemark: lead.lastRemark,
        enquiryCount: lead.enquiryCount,
        assignedAt: lead.assignedAt,
      };
    });

    return sortSheet(rows);
  },
);
