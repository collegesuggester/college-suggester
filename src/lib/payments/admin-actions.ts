"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import { audit } from "@/lib/audit/audit";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import {
  isSubscriptionStatus,
  type OfflineError,
  OFFLINE_METHOD_LABELS,
  parseOfflinePayment,
  SUBSCRIPTION_STATUS_LABELS,
} from "./offline";
import { markOrderPaid } from "./orders";
import { notifyOrderPaid, notifyRefund } from "./payment-notices";
import { isRefundable, parseRefund, type RefundError } from "./refund-rules";
import { refundOrder as makeRefund } from "./refunds";
import { paiseToRupees, planSnapshot } from "./rules";

/**
 * Managing plans in the admin panel (ADM-03): recording a payment made
 * outside the website, and marking a plan completed or cancelled. Admins
 * only ("payments.manage"), checked here, since Server Actions can be called
 * directly. Every change is in the lead's history and the activity log.
 */

export type AdminPaymentState =
  | { status: "idle" }
  | { status: "saved"; code?: string; pending?: boolean }
  | {
      status: "error";
      reason:
        | OfflineError
        | RefundError
        | "notAllowed"
        | "notFound"
        | "noPhone"
        | "notStudentNumber"
        | "notRefundable"
        | "gatewayUnavailable"
        | "gatewayRefused";
      /** What the gateway said, when it refused. */
      message?: string;
    };

async function admin() {
  const user = await getSignedInUser();
  return user && isStaff(user.role) && can(user.role, "payments.manage")
    ? user
    : null;
}

export async function recordOfflinePayment(
  _previous: AdminPaymentState,
  formData: FormData,
): Promise<AdminPaymentState> {
  const user = await admin();
  if (!user) return { status: "error", reason: "notAllowed" };

  const parsed = parseOfflinePayment(Object.fromEntries(formData));
  if (!parsed.ok) return { status: "error", reason: parsed.error };
  const values = parsed.values;

  const lead = await db.lead.findUnique({
    where: { code: String(formData.get("leadCode") ?? "") },
    select: {
      id: true,
      code: true,
      name: true,
      phone: true,
      locale: true,
      studentUserId: true,
      assignedPartnerId: true,
    },
  });
  if (!lead) return { status: "error", reason: "notFound" };
  // Plans belong to a student account, which is keyed by mobile number.
  if (!lead.phone) return { status: "error", reason: "noPhone" };

  const plan = await db.plan.findUnique({
    where: { slug: values.planSlug },
    select: {
      id: true,
      slug: true,
      tier: true,
      pricePaise: true,
      includesDedicatedMentor: true,
      translations: {
        where: { locale: { in: [lead.locale, "en"] } },
        select: { locale: true, name: true, features: true },
      },
    },
  });
  const text =
    plan?.translations.find((row) => row.locale === lead.locale) ??
    plan?.translations.find((row) => row.locale === "en");
  if (!plan || !text) return { status: "error", reason: "plan" };

  // The student's account: theirs if they have signed in, otherwise made
  // now from their number; the code sign-in finds the same one later.
  let studentUserId = lead.studentUserId;
  if (!studentUserId) {
    const existing = await db.user.findUnique({
      where: { phone: lead.phone },
      select: { id: true, role: true },
    });
    if (existing && existing.role !== "student") {
      return { status: "error", reason: "notStudentNumber" };
    }
    studentUserId =
      existing?.id ??
      (
        await db.user.create({
          data: {
            role: "student",
            name: lead.name,
            phone: lead.phone,
            preferredLocale: lead.locale,
          },
          select: { id: true },
        })
      ).id;
    await db.lead.updateMany({
      where: { id: lead.id, studentUserId: null },
      data: { studentUserId },
    });
  }

  const order = await db.order.create({
    data: {
      studentUserId,
      leadId: lead.id,
      planId: plan.id,
      planSnapshot: planSnapshot(
        {
          slug: plan.slug,
          tier: plan.tier,
          name: text.name,
          features: text.features,
          // What was actually paid, which may differ from the list price.
          pricePaise: values.amountPaise,
          includesDedicatedMentor: plan.includesDedicatedMentor,
        },
        text.locale,
      ) as unknown as Prisma.InputJsonValue,
      amountPaise: values.amountPaise,
      gateway: "offline",
      recordedById: user.id,
      creditedPartnerId: values.creditPartner ? lead.assignedPartnerId : null,
    },
    select: { id: true, code: true },
  });

  const result = await markOrderPaid({
    orderId: order.id,
    gatewayPaymentId: `offline_${randomUUID()}`,
    method: values.method,
    amountPaise: values.amountPaise,
    raw: {
      reference: values.reference,
      paidOn: values.paidAt.toISOString(),
      recordedBy: user.name,
    },
    actor: { id: user.id, name: user.name, role: user.role },
  });
  if (result.status !== "paid") return { status: "error", reason: "notFound" };
  // The day it was really paid, not the day it was typed in.
  await db.order.update({
    where: { id: order.id },
    data: { paidAt: values.paidAt },
  });
  await db.subscription.updateMany({
    where: { orderId: order.id },
    data: { startedAt: values.paidAt },
  });
  await db.leadActivity.create({
    data: {
      leadId: lead.id,
      actorUserId: user.id,
      type: "remark",
      note: `Offline payment recorded: ₹${paiseToRupees(values.amountPaise).toLocaleString("en-IN")} by ${OFFLINE_METHOD_LABELS[values.method]}${values.reference ? ` (${values.reference})` : ""}`,
    },
  });
  await notifyOrderPaid(order.id);

  revalidatePath(`/admin/leads/${lead.code}`);
  revalidatePath("/admin/payments");
  return { status: "saved", code: order.code };
}

export async function setSubscriptionStatus(
  _previous: AdminPaymentState,
  formData: FormData,
): Promise<AdminPaymentState> {
  const user = await admin();
  if (!user) return { status: "error", reason: "notAllowed" };
  const status = formData.get("status");
  if (!isSubscriptionStatus(status)) {
    return { status: "error", reason: "notFound" };
  }

  const subscription = await db.subscription.findFirst({
    where: { order: { code: String(formData.get("orderCode") ?? "") } },
    select: {
      id: true,
      status: true,
      order: {
        select: {
          id: true,
          code: true,
          planSnapshot: true,
          lead: { select: { id: true, code: true } },
        },
      },
    },
  });
  if (!subscription) return { status: "error", reason: "notFound" };
  if (subscription.status === status) return { status: "saved" };

  const { order } = subscription;
  const note = `Plan ${order.code}: ${SUBSCRIPTION_STATUS_LABELS[subscription.status]} → ${SUBSCRIPTION_STATUS_LABELS[status]}`;
  await db.$transaction([
    db.subscription.update({
      where: { id: subscription.id },
      data: { status },
    }),
    db.leadActivity.create({
      data: {
        leadId: order.lead.id,
        actorUserId: user.id,
        type: "remark",
        note,
      },
    }),
  ]);
  await audit({
    action: "payment.plan_status",
    entityType: "order",
    entityId: order.id,
    entityLabel: order.code,
    parentId: order.lead.id,
    summary: `${order.lead.code}: ${note}.`,
    changes: { status: { from: subscription.status, to: status } },
  });
  revalidatePath(`/admin/leads/${order.lead.code}`);
  revalidatePath("/admin/payments");
  return { status: "saved" };
}

/**
 * Gives back all or part of a payment (ADM-03): online payments through
 * their gateway, offline ones recorded as returned by hand. See refunds.ts.
 */
export async function refundOrder(
  _previous: AdminPaymentState,
  formData: FormData,
): Promise<AdminPaymentState> {
  const user = await admin();
  if (!user) return { status: "error", reason: "notAllowed" };

  const order = await db.order.findUnique({
    where: { code: String(formData.get("orderCode") ?? "") },
    select: {
      id: true,
      status: true,
      gateway: true,
      amountPaise: true,
      refundedPaise: true,
      lead: { select: { code: true } },
    },
  });
  if (!order) return { status: "error", reason: "notFound" };
  if (!isRefundable(order.status)) {
    return { status: "error", reason: "notRefundable" };
  }
  const parsed = parseRefund(Object.fromEntries(formData), order);
  if (!parsed.ok) return { status: "error", reason: parsed.error };

  const result = await makeRefund({
    orderId: order.id,
    ...parsed.values,
    actor: { id: user.id, name: user.name, role: user.role },
  });
  revalidatePath(`/admin/leads/${order.lead.code}`);
  revalidatePath("/admin/payments");
  if (!result.ok) {
    return { status: "error", reason: result.reason, message: result.message };
  }
  await notifyRefund(result.refundId);
  return { status: "saved", pending: result.status === "pending" };
}
