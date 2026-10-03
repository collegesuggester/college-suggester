"use client";

import { useActionState, useId } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type AdminPaymentState,
  recordOfflinePayment,
  setSubscriptionStatus,
} from "@/lib/payments/admin-actions";
import {
  OFFLINE_METHOD_LABELS,
  OFFLINE_METHODS,
  SUBSCRIPTION_STATUS_LABELS,
  SUBSCRIPTION_STATUSES,
  type SubscriptionStatus,
} from "@/lib/payments/offline";

export type LeadOrderItem = {
  code: string;
  statusLabel: string;
  paid: boolean;
  planName: string;
  amount: string;
  when: string;
  how: string | null;
  creditedPartner: string | null;
  subscriptionStatus: SubscriptionStatus | null;
};

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";
const labelClasses = "block text-sm font-medium text-gray-700";

const ERRORS: Record<string, string> = {
  plan: "Choose a plan.",
  amount: "Enter the amount in whole rupees (up to ₹5,00,000).",
  method: "Choose how it was paid.",
  paidOn: "Enter the day it was paid: not in the future, within the last year.",
  reference: "The reference can be up to 100 characters.",
  notAllowed: "Only admins can do this.",
  notFound: "That record no longer exists. Reload the page.",
  noPhone: "This lead has no mobile number, so it can't hold a plan.",
  notStudentNumber:
    "This number belongs to a partner or staff account, not a student.",
};

function Problem({ state }: { state: AdminPaymentState }) {
  return state.status === "error" ? (
    <p role="alert" className="text-sm text-red-700">
      {ERRORS[state.reason]}
    </p>
  ) : null;
}

function PlanStatusForm({ order }: { order: LeadOrderItem }) {
  const id = useId();
  const [state, action, pending] = useActionState<AdminPaymentState, FormData>(
    setSubscriptionStatus,
    { status: "idle" },
  );
  return (
    <form action={action} className="mt-2 flex flex-wrap items-end gap-2">
      <input type="hidden" name="orderCode" value={order.code} />
      <div>
        <label className="sr-only" htmlFor={`${id}-status`}>
          Plan status for {order.code}
        </label>
        <select
          id={`${id}-status`}
          name="status"
          defaultValue={order.subscriptionStatus ?? "active"}
          className="min-h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"
        >
          {SUBSCRIPTION_STATUSES.map((status) => (
            <option key={status} value={status}>
              Plan {SUBSCRIPTION_STATUS_LABELS[status].toLowerCase()}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" size="sm" variant="outline" loading={pending}>
        Update plan
      </Button>
      {state.status === "saved" && (
        <span className="text-sm text-green-700">Saved.</span>
      )}
      <Problem state={state} />
    </form>
  );
}

function OfflinePaymentForm({
  leadCode,
  plans,
  hasPartner,
  today,
}: {
  leadCode: string;
  plans: { slug: string; name: string; priceRupees: number }[];
  hasPartner: boolean;
  today: string;
}) {
  const id = useId();
  const [state, action, pending] = useActionState<AdminPaymentState, FormData>(
    recordOfflinePayment,
    { status: "idle" },
  );
  return (
    <details className="rounded-md border border-dashed border-gray-300 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-primary-700">
        + Record an offline payment
      </summary>
      <p className="mt-2 text-xs text-gray-500">
        For a student who paid in cash, by bank transfer, UPI to our account or
        cheque. It then counts like an online payment: the plan starts and the
        student gets a receipt if they gave an email.
      </p>
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="leadCode" value={leadCode} />
        <div>
          <label className={labelClasses} htmlFor={`${id}-plan`}>
            Plan
          </label>
          <select
            id={`${id}-plan`}
            name="planSlug"
            required
            className={fieldClasses}
          >
            {plans.map((plan) => (
              <option key={plan.slug} value={plan.slug}>
                {plan.name} (list price ₹
                {plan.priceRupees.toLocaleString("en-IN")})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClasses} htmlFor={`${id}-amount`}>
            Amount received (₹)
          </label>
          <input
            id={`${id}-amount`}
            name="amount"
            inputMode="numeric"
            required
            className={fieldClasses}
          />
        </div>
        <div>
          <label className={labelClasses} htmlFor={`${id}-method`}>
            Paid by
          </label>
          <select
            id={`${id}-method`}
            name="method"
            required
            className={fieldClasses}
          >
            {OFFLINE_METHODS.map((method) => (
              <option key={method} value={method}>
                {OFFLINE_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClasses} htmlFor={`${id}-paid-on`}>
            Paid on
          </label>
          <input
            id={`${id}-paid-on`}
            name="paidOn"
            type="date"
            required
            max={today}
            defaultValue={today}
            className={fieldClasses}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClasses} htmlFor={`${id}-reference`}>
            Reference (optional)
          </label>
          <input
            id={`${id}-reference`}
            name="reference"
            maxLength={100}
            placeholder="Receipt number, UTR or cheque number"
            className={fieldClasses}
          />
        </div>
        {hasPartner && (
          <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2">
            <input
              type="checkbox"
              name="creditPartner"
              defaultChecked
              className="size-4"
            />
            Credit this sale to the student&rsquo;s partner
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" size="sm" loading={pending}>
            Record payment
          </Button>
          {state.status === "saved" && (
            <span className="text-sm text-green-700">
              Recorded as {state.code}.
            </span>
          )}
          <Problem state={state} />
        </div>
      </form>
    </details>
  );
}

/**
 * A lead's orders for the admin (ADM-03): how each was paid, who the sale
 * is credited to, and, for admins who manage payments, the plan's state and
 * recording a payment made outside the website.
 */
export function LeadOrders({
  leadCode,
  orders,
  canManage,
  plans,
  hasPartner,
  today,
}: {
  leadCode: string;
  orders: LeadOrderItem[];
  canManage: boolean;
  plans: { slug: string; name: string; priceRupees: number }[];
  hasPartner: boolean;
  today: string;
}) {
  return (
    <div className="grid gap-3">
      {orders.length === 0 ? (
        <p className="text-sm text-gray-600">No orders yet.</p>
      ) : (
        <ol aria-label="Orders" className="grid gap-3">
          {orders.map((order) => (
            <li key={order.code} className="text-sm">
              <p className="flex flex-wrap items-center gap-2 text-gray-800">
                <span className="font-mono font-semibold">{order.code}</span>
                <Badge tone={order.paid ? "green" : "gray"}>
                  {order.statusLabel}
                </Badge>
                {order.subscriptionStatus &&
                  order.subscriptionStatus !== "active" && (
                    <Badge tone="violet">
                      Plan{" "}
                      {SUBSCRIPTION_STATUS_LABELS[
                        order.subscriptionStatus
                      ].toLowerCase()}
                    </Badge>
                  )}
                <span>
                  {order.planName} · {order.amount}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-gray-500">
                {order.when}
                {order.how && ` · ${order.how}`}
                {order.creditedPartner &&
                  ` · sale credited to ${order.creditedPartner}`}
              </p>
              {canManage && order.subscriptionStatus && (
                <PlanStatusForm order={order} />
              )}
            </li>
          ))}
        </ol>
      )}
      {canManage && plans.length > 0 && (
        <OfflinePaymentForm
          leadCode={leadCode}
          plans={plans}
          hasPartner={hasPartner}
          today={today}
        />
      )}
    </div>
  );
}
