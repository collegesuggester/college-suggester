import "server-only";

import { cache } from "react";

import { maskPhone } from "@/lib/contact";
import { db } from "@/lib/db";
import type { LeadStatus } from "@/lib/leads/lead-status";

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
  status: LeadStatus;
  course: string | null;
  city: string | null;
  percentage: number | null;
  nextFollowUpAt: Date | null;
  lastRemark: string | null;
  enquiryCount: number;
  assignedAt: Date | null;
};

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
        status: true,
        preferredCourseText: true,
        preferredCourse: {
          select: {
            translations: { where: { locale: "en" }, select: { name: true } },
          },
        },
        preferredCityText: true,
        percentage: true,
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
        status: lead.status,
        course:
          lead.preferredCourse?.translations[0]?.name ??
          lead.preferredCourseText,
        city: lead.preferredCityText,
        percentage: lead.percentage === null ? null : Number(lead.percentage),
        nextFollowUpAt: lead.nextFollowUpAt,
        lastRemark: lead.lastRemark,
        enquiryCount: lead.enquiryCount,
        assignedAt: lead.assignedAt,
      };
    });

    return sortSheet(rows);
  },
);
