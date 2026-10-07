import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { todayInIndia } from "@/lib/catalogue/university-schema";
import { db } from "@/lib/db";
import { leadSearchWhere } from "@/lib/leads/lead-search";

import {
  type ExportOrder,
  orderCodeQuery,
  type OrderStatus,
  type PaymentFilters,
  PAYMENTS_PAGE_SIZE,
  paymentsWindow,
} from "./admin-filters";
import { MONEY_STATUSES, SOLD_STATUSES } from "./refund-rules";
import { readPlanSnapshot } from "./rules";

/**
 * Reading orders (PAY): the admin's Payments page and export, one lead's
 * orders, and a student's own subscription and payment history. Callers
 * check who is asking; the student lists only ever take the student's own id.
 */

function adminWhere(filters: PaymentFilters): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (filters.status) where.status = filters.status;
  const window = paymentsWindow(filters);
  if (window.gte || window.lt) where.createdAt = window;

  const code = orderCodeQuery(filters.q);
  if (code) {
    where.code = code;
  } else {
    const lead = leadSearchWhere(filters.q);
    if (lead) where.lead = lead;
  }
  return where;
}

const adminSelect = {
  id: true,
  code: true,
  status: true,
  amountPaise: true,
  refundedPaise: true,
  gateway: true,
  createdAt: true,
  paidAt: true,
  planSnapshot: true,
  payments: {
    where: { status: "captured" },
    take: 1,
    select: { method: true, gatewayPaymentId: true },
  },
  creditedPartner: {
    select: { name: true, partnerProfile: { select: { code: true } } },
  },
  lead: {
    select: {
      code: true,
      name: true,
      phone: true,
      email: true,
      assignedPartner: {
        select: { name: true, partnerProfile: { select: { code: true } } },
      },
    },
  },
} satisfies Prisma.OrderSelect;

type AdminOrderRow = Prisma.OrderGetPayload<{ select: typeof adminSelect }>;

function toExport(order: AdminOrderRow): ExportOrder {
  const payment = order.payments[0];
  return {
    code: order.code,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    status: order.status,
    planName: readPlanSnapshot(order.planSnapshot)?.name ?? "",
    amountPaise: order.amountPaise,
    refundedPaise: order.refundedPaise,
    gateway: order.gateway,
    method: payment?.method ?? null,
    gatewayPaymentId: payment?.gatewayPaymentId ?? null,
    leadCode: order.lead.code,
    studentName: order.lead.name,
    phone: order.lead.phone,
    email: order.lead.email,
    partnerCode: order.lead.assignedPartner?.partnerProfile?.code ?? null,
    partnerName: order.lead.assignedPartner?.name ?? null,
    creditedPartnerCode: order.creditedPartner?.partnerProfile?.code ?? null,
  };
}

export type AdminPayments = {
  items: ExportOrder[];
  total: number;
  /** Money kept in this view, in paise: received less refunded. */
  collectedPaise: number;
  /** Given back in this view, in paise (including refunds on their way). */
  refundedPaise: number;
  /** Orders that are a sale: paid, or only partly refunded. */
  paidCount: number;
  pages: number;
};

export async function listPaymentsForAdmin(
  filters: PaymentFilters,
): Promise<AdminPayments> {
  const where = adminWhere(filters);
  const [rows, total, money, sold] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * PAYMENTS_PAGE_SIZE,
      take: PAYMENTS_PAGE_SIZE,
      select: adminSelect,
    }),
    db.order.count({ where }),
    db.order.aggregate({
      where: { AND: [where, { status: { in: [...MONEY_STATUSES] } }] },
      _sum: { amountPaise: true, refundedPaise: true },
    }),
    db.order.count({
      where: { AND: [where, { status: { in: [...SOLD_STATUSES] } }] },
    }),
  ]);
  return {
    items: rows.map(toExport),
    total,
    collectedPaise:
      (money._sum.amountPaise ?? 0) - (money._sum.refundedPaise ?? 0),
    refundedPaise: money._sum.refundedPaise ?? 0,
    paidCount: sold,
    pages: Math.max(1, Math.ceil(total / PAYMENTS_PAGE_SIZE)),
  };
}

/** Everything the filters match, for the Excel file (capped, like leads). */
export async function listPaymentsForExport(
  filters: PaymentFilters,
): Promise<ExportOrder[]> {
  const rows = await db.order.findMany({
    where: adminWhere(filters),
    orderBy: { createdAt: "desc" },
    take: 10_000,
    select: adminSelect,
  });
  return rows.map(toExport);
}

export type LeadOrder = {
  code: string;
  status: string;
  planName: string;
  amountPaise: number;
  refundedPaise: number;
  refunds: {
    amountPaise: number;
    status: "pending" | "processed" | "failed";
    method: string;
    reason: string;
    failedReason: string | null;
    createdAt: Date;
  }[];
  createdAt: Date;
  paidAt: Date | null;
  gateway: string;
  /** For an offline payment: "cash", "bank_transfer"… */
  method: string | null;
  creditedPartner: string | null;
  /** The plan, once paid: active, completed or cancelled. */
  subscriptionStatus: "active" | "completed" | "cancelled" | null;
};

/** A lead's orders, newest first, for its page in the admin panel. */
export async function listOrdersForLead(
  leadCode: string,
): Promise<LeadOrder[]> {
  const rows = await db.order.findMany({
    where: { lead: { code: leadCode } },
    orderBy: { createdAt: "desc" },
    select: {
      code: true,
      status: true,
      amountPaise: true,
      refundedPaise: true,
      createdAt: true,
      paidAt: true,
      planSnapshot: true,
      gateway: true,
      payments: {
        where: { status: "captured" },
        take: 1,
        select: { method: true },
      },
      refunds: {
        orderBy: { createdAt: "asc" },
        select: {
          amountPaise: true,
          status: true,
          method: true,
          reason: true,
          failedReason: true,
          createdAt: true,
        },
      },
      creditedPartner: {
        select: { name: true, partnerProfile: { select: { code: true } } },
      },
      subscription: { select: { status: true } },
    },
  });
  return rows.map((row) => ({
    code: row.code,
    status: row.status,
    planName: readPlanSnapshot(row.planSnapshot)?.name ?? "—",
    amountPaise: row.amountPaise,
    refundedPaise: row.refundedPaise,
    refunds: row.refunds,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    gateway: row.gateway,
    method: row.payments[0]?.method ?? null,
    creditedPartner: row.creditedPartner
      ? `${row.creditedPartner.name}${row.creditedPartner.partnerProfile ? ` (${row.creditedPartner.partnerProfile.code})` : ""}`
      : null,
    subscriptionStatus: row.subscription?.status ?? null,
  }));
}

export type StudentPayment = {
  code: string;
  status: OrderStatus;
  planName: string;
  amountPaise: number;
  createdAt: Date;
  paidAt: Date | null;
  method: string | null;
  /** The newest attempt was declined and nothing has succeeded since. */
  lastAttemptFailed: boolean;
};

/** A student's own orders: their Payment history (DASH-02). */
export async function listStudentPayments(
  studentUserId: string,
): Promise<StudentPayment[]> {
  const rows = await db.order.findMany({
    where: { studentUserId },
    orderBy: { createdAt: "desc" },
    select: {
      code: true,
      status: true,
      amountPaise: true,
      createdAt: true,
      paidAt: true,
      planSnapshot: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true, method: true },
      },
    },
  });
  return rows.map((row) => ({
    code: row.code,
    status: row.status,
    planName: readPlanSnapshot(row.planSnapshot)?.name ?? "—",
    amountPaise: row.amountPaise,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    method: row.payments[0]?.method ?? null,
    lastAttemptFailed:
      row.status === "created" && row.payments[0]?.status === "failed",
  }));
}

export type StudentSubscription = {
  status: "active" | "completed" | "cancelled";
  startedAt: Date;
  orderCode: string;
  amountPaise: number;
  planName: string;
  features: string[];
  includesDedicatedMentor: boolean;
};

/** A student's plans, newest first: My Subscription (DASH-02). */
export async function listStudentSubscriptions(
  studentUserId: string,
): Promise<StudentSubscription[]> {
  const rows = await db.subscription.findMany({
    where: { studentUserId },
    orderBy: { startedAt: "desc" },
    select: {
      status: true,
      startedAt: true,
      order: {
        select: { code: true, amountPaise: true, planSnapshot: true },
      },
    },
  });
  return rows.map((row) => {
    const plan = readPlanSnapshot(row.order.planSnapshot);
    return {
      status: row.status,
      startedAt: row.startedAt,
      orderCode: row.order.code,
      amountPaise: row.order.amountPaise,
      planName: plan?.name ?? "—",
      features: plan?.features ?? [],
      includesDedicatedMentor: plan?.includesDedicatedMentor ?? false,
    };
  });
}

export type PaymentStats = {
  /** Paise kept (received less refunded) from payments since the 1st of
   * this month, India time. */
  collectedThisMonthPaise: number;
  plansSoldThisMonth: number;
  /** Students who have paid but have no partner yet: call them first. */
  paidWithoutMentor: number;
};

/** The money tiles on the admin dashboard. */
export async function getPaymentStats(): Promise<PaymentStats> {
  const monthStart = new Date(
    `${todayInIndia().slice(0, 7)}-01T00:00:00+05:30`,
  );
  const [month, sold, paidWithoutMentor] = await Promise.all([
    db.order.aggregate({
      where: {
        status: { in: [...MONEY_STATUSES] },
        paidAt: { gte: monthStart },
      },
      _sum: { amountPaise: true, refundedPaise: true },
    }),
    db.order.count({
      where: {
        status: { in: [...SOLD_STATUSES] },
        paidAt: { gte: monthStart },
      },
    }),
    db.lead.count({
      where: {
        archivedAt: null,
        assignedPartnerId: null,
        orders: { some: { status: { in: [...SOLD_STATUSES] } } },
      },
    }),
  ]);
  return {
    collectedThisMonthPaise:
      (month._sum.amountPaise ?? 0) - (month._sum.refundedPaise ?? 0),
    plansSoldThisMonth: sold,
    paidWithoutMentor,
  };
}
