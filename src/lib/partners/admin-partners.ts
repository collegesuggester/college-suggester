import "server-only";

import { cache } from "react";

import type { PartnerApplicationStatus } from "@/generated/prisma/enums";
import { localizedName } from "@/lib/catalogue/format";
import { db } from "@/lib/db";

/**
 * Reading partners and their applications for the admin panel (ADM-06).
 */

export const APPLICATION_STATUSES = [
  "new",
  "on_hold",
  "approved",
  "rejected",
] as const satisfies readonly PartnerApplicationStatus[];

export function isApplicationStatus(
  value: unknown,
): value is PartnerApplicationStatus {
  return (
    typeof value === "string" &&
    APPLICATION_STATUSES.includes(value as PartnerApplicationStatus)
  );
}

export type ApplicationRow = {
  id: string;
  name: string;
  city: string;
  phone: string;
  email: string;
  status: PartnerApplicationStatus;
  documentsVerified: boolean;
  createdAt: Date;
};

export const listApplications = cache(
  async (
    status: PartnerApplicationStatus | null,
  ): Promise<ApplicationRow[]> => {
    return db.partnerApplication.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        name: true,
        city: true,
        phone: true,
        email: true,
        status: true,
        documentsVerified: true,
        createdAt: true,
      },
    });
  },
);

export const countApplicationsByStatus = cache(
  async (): Promise<Record<string, number>> => {
    const rows = await db.partnerApplication.groupBy({
      by: ["status"],
      _count: { _all: true },
    });
    const counts: Record<string, number> = {};
    for (const row of rows) counts[row.status] = row._count._all;
    return counts;
  },
);

export const getApplication = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const application = await db.partnerApplication.findUnique({
    where: { id },
    include: {
      state: { select: { nameI18n: true } },
      consentText: { select: { text: true } },
      reviewedBy: { select: { name: true } },
      documentsVerifiedBy: { select: { name: true } },
      partnerProfile: { select: { code: true } },
    },
  });
  if (!application) return null;

  return {
    ...application,
    stateName: application.state
      ? localizedName(application.state.nameI18n, "en")
      : null,
  };
});

export type PartnerRow = {
  userId: string;
  code: string;
  name: string;
  email: string | null;
  suspended: boolean;
  openLeads: number;
  lastLoginAt: Date | null;
};

/** Every partner, with how many leads each is holding right now. */
export const listPartners = cache(async (): Promise<PartnerRow[]> => {
  const profiles = await db.partnerProfile.findMany({
    orderBy: { code: "asc" },
    select: {
      code: true,
      suspendedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          lastLoginAt: true,
          _count: { select: { assignedLeads: true } },
        },
      },
    },
  });

  return profiles.map((profile) => ({
    userId: profile.user.id,
    code: profile.code,
    name: profile.user.name,
    email: profile.user.email,
    suspended: profile.user.status !== "active",
    openLeads: profile.user._count.assignedLeads,
    lastLoginAt: profile.user.lastLoginAt,
  }));
});

/** Partners who can be given a lead today: never a suspended one. */
export const listAssignablePartners = cache(
  async (): Promise<{ userId: string; label: string }[]> => {
    const partners = await listPartners();
    return partners
      .filter((partner) => !partner.suspended)
      .map((partner) => ({
        userId: partner.userId,
        label: `${partner.code} — ${partner.name} (${partner.openLeads})`,
      }));
  },
);

export const getPartnerByCode = cache(async (code: string) => {
  if (!/^PT-\d{3,}$/.test(code)) return null;

  return db.partnerProfile.findUnique({
    where: { code },
    select: {
      code: true,
      languages: true,
      suspendedAt: true,
      suspendedReason: true,
      notes: true,
      createdAt: true,
      applicationId: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          lastLoginAt: true,
          mustChangePassword: true,
          _count: {
            select: {
              assignedLeads: true,
              addedLeads: true,
              leadAssignments: true,
              contactEvents: true,
            },
          },
        },
      },
    },
  });
});
