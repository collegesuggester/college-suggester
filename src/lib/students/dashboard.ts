import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";
import type { LeadStatus } from "@/lib/leads/lead-status";

import { type Academics, readAcademics } from "./academics";

/**
 * What a signed-in student sees about themselves (DASH-02, DASH-03): their
 * details, their enquiry's progress and, once one is assigned, their mentor
 * (the partner working with them) with a number to call or message.
 */

export type StudentHome = {
  name: string;
  phone: string | null;
  email: string | null;
  preferredLocale: string;
  verified: boolean;
  enquiry: { code: string; status: LeadStatus } | null;
  mentor: { name: string; phone: string | null } | null;
  /** From their enquiry; null until they have sent one. */
  academics: Academics | null;
};

export const getStudentHome = cache(
  async (userId: string): Promise<StudentHome | null> => {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        phone: true,
        email: true,
        preferredLocale: true,
        phoneVerifiedAt: true,
        studentLead: {
          select: {
            code: true,
            status: true,
            archivedAt: true,
            classQualification: true,
            class10Percentage: true,
            percentage: true,
            class12Stream: true,
            class12Board: true,
            passingYear: true,
            entranceExam: true,
            entranceRank: true,
            assignedPartner: {
              select: {
                name: true,
                status: true,
                partnerApplication: { select: { phone: true } },
              },
            },
          },
        },
      },
    });
    if (!user) return null;

    const lead = user.studentLead;
    const partner = lead?.assignedPartner;
    return {
      name: user.name,
      phone: user.phone,
      email: user.email,
      preferredLocale: user.preferredLocale,
      verified: user.phoneVerifiedAt !== null,
      enquiry:
        lead && !lead.archivedAt
          ? { code: lead.code, status: lead.status }
          : null,
      // A suspended partner isn't shown: the office reassigns the student.
      mentor:
        partner && partner.status === "active" && !lead?.archivedAt
          ? {
              name: partner.name,
              phone: partner.partnerApplication?.phone ?? null,
            }
          : null,
      academics: lead && !lead.archivedAt ? readAcademics(lead) : null,
    };
  },
);
