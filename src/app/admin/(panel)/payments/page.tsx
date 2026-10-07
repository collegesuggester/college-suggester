import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatRupees } from "@/lib/catalogue/format";
import { formatPhone } from "@/lib/contact";
import { MAX_QUERY_LENGTH } from "@/lib/leads/lead-search";
import {
  isOrderStatus,
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  type OrderStatus,
  parsePaymentFilters,
  paymentsHref,
} from "@/lib/payments/admin-filters";
import { listPaymentsForAdmin } from "@/lib/payments/payment-lists";
import { paiseToRupees } from "@/lib/payments/rules";

export const metadata: Metadata = { title: "Payments" };

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const STATUS_TONES: Record<OrderStatus, "green" | "amber" | "gray" | "violet"> =
  {
    paid: "green",
    created: "amber",
    failed: "gray",
    cancelled: "gray",
    refunded: "violet",
    partially_refunded: "violet",
  };

const inputClasses =
  "min-h-11 rounded-md border border-gray-300 bg-white px-3 text-[15px]";

/**
 * Every order and what it brought in (PAY). Admin and Super Admin only:
 * content editors and partners never see money. Filters live in the address,
 * so a view can be bookmarked, and the export downloads exactly this view.
 */
export default async function PaymentsPage({
  searchParams,
}: PageProps<"/admin/payments">) {
  const user = await getSignedInUser();
  // Checked here as well as in the layout: a layout isn't re-run on
  // client-side navigation.
  if (!user || !isStaff(user.role) || !can(user.role, "payments.read")) {
    notFound();
  }

  const filters = parsePaymentFilters(await searchParams);
  const result = await listPaymentsForAdmin(filters);
  const narrowed = filters.q || filters.status || filters.from || filters.to;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Payments</h1>
          <p className="mt-1 max-w-3xl text-sm text-gray-600">
            Every plan a student has ordered, paid or not. Amounts come from the
            plan&rsquo;s price when the order was made.
          </p>
        </div>
        <a
          href={paymentsHref(filters, {}, "/admin/payments/export")}
          className="inline-flex min-h-11 items-center rounded-md border border-gray-300 bg-white px-4 text-sm font-semibold text-ink hover:bg-gray-50"
        >
          Export to Excel
        </a>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <dt className="text-sm text-gray-600">Collected, after refunds</dt>
          <dd className="mt-1 text-2xl font-bold text-ink">
            {formatRupees(paiseToRupees(result.collectedPaise))}
          </dd>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <dt className="text-sm text-gray-600">Refunded</dt>
          <dd className="mt-1 text-2xl font-bold text-ink">
            {formatRupees(paiseToRupees(result.refundedPaise))}
          </dd>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <dt className="text-sm text-gray-600">Paid orders</dt>
          <dd className="mt-1 text-2xl font-bold text-ink">
            {result.paidCount}
          </dd>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <dt className="text-sm text-gray-600">All orders</dt>
          <dd className="mt-1 text-2xl font-bold text-ink">{result.total}</dd>
        </div>
      </dl>
      {narrowed && (
        <p className="-mt-2 text-xs text-gray-500">
          Totals are for the orders matching these filters.
        </p>
      )}

      {/* Plain GET, so the view is in the address. */}
      <form
        action="/admin/payments"
        method="get"
        className="flex flex-wrap items-end gap-2"
      >
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">Search</span>
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="ORD- code, name, mobile, LD- code"
            maxLength={MAX_QUERY_LENGTH}
            className={`${inputClasses} w-72`}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">Status</span>
          <select
            name="status"
            defaultValue={filters.status ?? ""}
            className={inputClasses}
          >
            <option value="">Any status</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">Ordered from</span>
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            className={inputClasses}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium text-gray-700">To</span>
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            className={inputClasses}
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-800"
        >
          Show
        </button>
        {narrowed && (
          <Link
            href="/admin/payments"
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary-700 hover:bg-primary-50"
          >
            Clear
          </Link>
        )}
      </form>

      {result.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center text-gray-600">
          {narrowed
            ? "No orders match. Try fewer filters."
            : "No orders yet. They appear here when students buy a plan."}
        </div>
      ) : (
        <ul aria-label="Orders" className="grid gap-2">
          {result.items.map((order) => (
            <li
              key={order.code}
              className="rounded-lg border border-gray-200 bg-white p-3"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-mono text-sm font-semibold text-ink">
                  {order.code}
                </span>
                <Badge
                  tone={
                    isOrderStatus(order.status)
                      ? STATUS_TONES[order.status]
                      : "gray"
                  }
                >
                  {isOrderStatus(order.status)
                    ? ORDER_STATUS_LABELS[order.status]
                    : order.status}
                </Badge>
                <span className="ms-auto text-lg font-bold text-ink">
                  {formatRupees(paiseToRupees(order.amountPaise))}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700">
                <span className="font-medium text-ink">{order.planName}</span>
                <Link
                  href={`/admin/leads/${order.leadCode}` as Route}
                  className="text-primary-700 hover:underline"
                >
                  {order.studentName} · {order.leadCode}
                </Link>
                {order.phone && <span>{formatPhone(order.phone)}</span>}
                {order.partnerName && (
                  <span>
                    Partner: {order.partnerName}
                    {order.partnerCode && ` (${order.partnerCode})`}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Ordered {when.format(order.createdAt)}
                {order.paidAt && ` · paid ${when.format(order.paidAt)}`}
                {order.method && ` · ${order.method}`}
                {order.gateway === "practice" && " · practice payment"}
                {order.gateway === "offline" && " · recorded offline"}
                {order.creditedPartnerCode &&
                  ` · sale credited to ${order.creditedPartnerCode}`}
                {order.refundedPaise > 0 &&
                  ` · ${formatRupees(paiseToRupees(order.refundedPaise))} refunded`}
              </p>
            </li>
          ))}
        </ul>
      )}

      {result.pages > 1 && (
        <nav
          aria-label="Pages"
          className="flex items-center justify-between text-sm"
        >
          {filters.page > 1 ? (
            <Link
              href={paymentsHref(filters, { page: filters.page - 1 }) as Route}
              className="rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-gray-600">
            Page {filters.page} of {result.pages}
          </span>
          {filters.page < result.pages ? (
            <Link
              href={paymentsHref(filters, { page: filters.page + 1 }) as Route}
              className="rounded-md border border-gray-300 bg-white px-3 py-2"
            >
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
