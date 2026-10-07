/**
 * The admin Payments page (PAY): its filters, read from and written back to
 * the address bar so a view ("everything paid in September") can be
 * bookmarked, and the Excel export's rows. Pure, so it is unit-tested.
 */
import { activityWindow } from "@/lib/audit/activity-filters";
import {
  exportPhone,
  exportWords,
  istStamp,
  safeCell,
} from "@/lib/leads/lead-export";
import { MAX_QUERY_LENGTH } from "@/lib/leads/lead-search";

import { normaliseOrderCode, paiseToRupees } from "./rules";

export const ORDER_STATUSES = [
  "created",
  "paid",
  "failed",
  "cancelled",
  "refunded",
  "partially_refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** What each status is called in the panel. Staff pages are English only. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  created: "Awaiting payment",
  paid: "Paid",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  partially_refunded: "Partly refunded",
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" && ORDER_STATUSES.includes(value as OrderStatus)
  );
}

export type PaymentFilters = {
  /** An ORD- code, or what the leads search takes: name, mobile, LD- code. */
  q: string;
  status: OrderStatus | null;
  /** "2026-09-01", inclusive, in India time; matched to when it was ordered. */
  from: string | null;
  to: string | null;
  page: number;
};

export const EMPTY_PAYMENT_FILTERS: PaymentFilters = {
  q: "",
  status: null,
  from: null,
  to: null,
  page: 1,
};

export const PAYMENTS_PAGE_SIZE = 50;

type Raw = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function day(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : value;
}

export function parsePaymentFilters(params: Raw): PaymentFilters {
  const status = single(params.status);
  const page = Number.parseInt(single(params.page), 10);
  return {
    q: single(params.q).slice(0, MAX_QUERY_LENGTH),
    status: isOrderStatus(status) ? status : null,
    from: day(single(params.from)),
    to: day(single(params.to)),
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

/** The same view with some filters changed; a new filter starts at page 1. */
export function paymentsHref(
  filters: PaymentFilters,
  changes: Partial<PaymentFilters> = {},
  base: "/admin/payments" | "/admin/payments/export" = "/admin/payments",
): string {
  const onlyPage = Object.keys(changes).every((key) => key === "page");
  const next = {
    ...filters,
    ...changes,
    page: changes.page ?? (onlyPage ? filters.page : 1),
  };
  const query = new URLSearchParams();
  if (next.q) query.set("q", next.q);
  if (next.status) query.set("status", next.status);
  if (next.from) query.set("from", next.from);
  if (next.to) query.set("to", next.to);
  if (next.page > 1 && base === "/admin/payments") {
    query.set("page", String(next.page));
  }
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}

/** An order code typed into the search, if that is what it is. */
export function orderCodeQuery(q: string): string | null {
  return normaliseOrderCode(q);
}

/** The UTC window for the "from" / "to" days, read as India time. */
export function paymentsWindow(filters: Pick<PaymentFilters, "from" | "to">) {
  return activityWindow(filters);
}

export type ExportOrder = {
  code: string;
  createdAt: Date;
  paidAt: Date | null;
  status: string;
  planName: string;
  amountPaise: number;
  /** Given back, in paise (including refunds on their way). */
  refundedPaise: number;
  gateway: string;
  method: string | null;
  gatewayPaymentId: string | null;
  leadCode: string;
  studentName: string;
  phone: string | null;
  email: string | null;
  partnerCode: string | null;
  partnerName: string | null;
  /** The partner the sale is credited to (their payment link, or offline). */
  creditedPartnerCode: string | null;
};

/** The header row, in the order of every data row. */
export const PAYMENT_EXPORT_HEADINGS = [
  "Order ID",
  "Ordered",
  "Paid",
  "Status",
  "Plan",
  "Amount (Rs)",
  "Refunded (Rs)",
  "Gateway",
  "Method",
  "Gateway Payment ID",
  "Lead ID",
  "Student",
  "Mobile",
  "Email",
  "Partner ID",
  "Partner",
  "Sale Credited To",
] as const;

/** One order as a row of plain values, matching PAYMENT_EXPORT_HEADINGS. */
export function paymentExportRow(order: ExportOrder): (string | number)[] {
  return [
    order.code,
    istStamp(order.createdAt),
    istStamp(order.paidAt),
    isOrderStatus(order.status)
      ? ORDER_STATUS_LABELS[order.status]
      : exportWords(order.status),
    safeCell(order.planName),
    paiseToRupees(order.amountPaise),
    order.refundedPaise ? paiseToRupees(order.refundedPaise) : "",
    exportWords(order.gateway),
    order.method ? exportWords(order.method) : "",
    safeCell(order.gatewayPaymentId),
    order.leadCode,
    safeCell(order.studentName),
    exportPhone(order.phone),
    safeCell(order.email),
    order.partnerCode ?? "",
    safeCell(order.partnerName),
    order.creditedPartnerCode ?? "",
  ];
}

/** payments-2026-10-03.xlsx */
export function paymentExportFileName(now: Date): string {
  return `payments-${istStamp(now).slice(0, 10)}.xlsx`;
}
