"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";

import { localizedPath } from "@/i18n/alternates";
import { routing } from "@/i18n/routing";
import { getSignedInUser, type SignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createRateLimiter } from "@/lib/security/rate-limit";

import { notifyTicketMessage } from "./ticket-notices";
import { getTicket } from "./tickets";
import {
  parseQuestion,
  parseReply,
  type QuestionError,
  statusAfterMessage,
} from "./rules";

/**
 * Asking and answering students' questions. Checked here every time, since
 * Server Actions can be called directly: a student asks and writes on their
 * own questions; their mentor and the admin answer.
 */

export type TicketState =
  | { status: "idle" }
  | { status: "sent" }
  | {
      status: "error";
      reason: QuestionError | "signIn" | "notFound" | "tooMany";
    };

/** A student writes a few; dozens an hour is a script. */
const limiter = createRateLimiter({ limit: 20, windowMs: 60 * 60_000 });

/** At most this many questions open at once per student. */
const MAX_OPEN = 10;

function refresh() {
  revalidatePath("/[locale]/student/support", "layout");
  revalidatePath("/admin/support", "layout");
  revalidatePath("/partner/questions", "layout");
}

async function authorFor(user: SignedInUser) {
  if (user.role !== "student") return user.name;
  // A student signed up by code may still be called "Student".
  if (user.name !== "Student") return user.name;
  const lead = await db.lead.findFirst({
    where: { studentUserId: user.id },
    select: { name: true },
  });
  return lead?.name ?? user.name;
}

export async function askQuestion(
  _previous: TicketState,
  formData: FormData,
): Promise<TicketState> {
  const user = await getSignedInUser();
  if (user?.role !== "student") return { status: "error", reason: "signIn" };
  if (!limiter.check(user.id).allowed) {
    return { status: "error", reason: "tooMany" };
  }
  const parsed = parseQuestion({
    subject: formData.get("subject"),
    message: formData.get("message"),
  });
  if (!parsed.ok) return { status: "error", reason: parsed.error };

  const open = await db.supportTicket.count({
    where: { studentUserId: user.id, status: { not: "closed" } },
  });
  if (open >= MAX_OPEN) return { status: "error", reason: "tooMany" };

  const authorName = await authorFor(user);
  const ticket = await db.supportTicket.create({
    data: {
      studentUserId: user.id,
      subject: parsed.subject,
      status: "open",
      messages: {
        create: {
          authorId: user.id,
          authorRole: "student",
          authorName,
          body: parsed.message,
        },
      },
    },
    select: { code: true },
  });
  await notifyTicketMessage(ticket.code, "student");
  refresh();

  const localeInput = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, localeInput)
    ? localeInput
    : routing.defaultLocale;
  redirect(localizedPath(locale, `/student/support/${ticket.code}`) as Route);
}

/** Anyone allowed to see the question adds to its thread. */
export async function replyToTicket(
  _previous: TicketState,
  formData: FormData,
): Promise<TicketState> {
  const user = await getSignedInUser();
  if (!user) return { status: "error", reason: "signIn" };
  if (!limiter.check(user.id).allowed) {
    return { status: "error", reason: "tooMany" };
  }
  const ticket = await getTicket(user, String(formData.get("code") ?? ""));
  if (!ticket) return { status: "error", reason: "notFound" };
  const parsed = parseReply(formData.get("message"));
  if (!parsed.ok) return { status: "error", reason: "message" };

  const fromStudent = user.role === "student";
  const now = new Date();
  await db.$transaction([
    db.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        authorId: user.id,
        authorRole: user.role,
        authorName: await authorFor(user),
        body: parsed.message,
        createdAt: now,
      },
    }),
    db.supportTicket.update({
      where: { id: ticket.id },
      data: { status: statusAfterMessage(fromStudent), lastMessageAt: now },
    }),
  ]);
  await notifyTicketMessage(ticket.code, fromStudent ? "student" : "staff");
  refresh();
  return { status: "sent" };
}

/** Closes a question, or opens it again. The student or anyone answering. */
export async function setTicketClosed(
  _previous: TicketState,
  formData: FormData,
): Promise<TicketState> {
  const user = await getSignedInUser();
  if (!user) return { status: "error", reason: "signIn" };
  const ticket = await getTicket(user, String(formData.get("code") ?? ""));
  if (!ticket) return { status: "error", reason: "notFound" };
  const close = formData.get("close") === "true";
  await db.supportTicket.update({
    where: { id: ticket.id },
    data: {
      status: close ? "closed" : statusAfterMessage(user.role === "student"),
    },
  });
  refresh();
  return { status: "sent" };
}
