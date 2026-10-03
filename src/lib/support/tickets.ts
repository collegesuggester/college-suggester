import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { SignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import type { TicketStatus } from "./rules";

/**
 * Reading students' questions. Who may see one: the student who asked, the
 * admin (anyone who may read every lead), and the partner the student's
 * lead is assigned to. Everyone else is told "not found".
 */

export type TicketSummary = {
  code: string;
  subject: string;
  status: TicketStatus;
  lastMessageAt: Date;
  messages: number;
  studentName: string;
  leadCode: string | null;
};

export type TicketThread = TicketSummary & {
  id: string;
  isOwner: boolean;
  thread: {
    id: string;
    authorName: string;
    authorRole: string;
    fromStudent: boolean;
    body: string;
    createdAt: Date;
  }[];
};

const isAdmin = (user: SignedInUser) =>
  user.role === "admin" || user.role === "super_admin";

/** The questions this person may see, as a database filter. */
function visibleTo(user: SignedInUser): Prisma.SupportTicketWhereInput | null {
  if (user.role === "student") return { studentUserId: user.id };
  if (isAdmin(user)) return {};
  if (user.role === "partner") {
    return { student: { studentLead: { assignedPartnerId: user.id } } };
  }
  return null; // content editors never see students' messages
}

const summarySelect = {
  code: true,
  subject: true,
  status: true,
  lastMessageAt: true,
  _count: { select: { messages: true } },
  student: {
    select: { name: true, studentLead: { select: { code: true } } },
  },
} satisfies Prisma.SupportTicketSelect;

type SummaryRow = Prisma.SupportTicketGetPayload<{
  select: typeof summarySelect;
}>;

function toSummary(row: SummaryRow): TicketSummary {
  return {
    code: row.code,
    subject: row.subject,
    status: row.status,
    lastMessageAt: row.lastMessageAt,
    messages: row._count.messages,
    studentName: row.student.name,
    leadCode: row.student.studentLead?.code ?? null,
  };
}

/** Newest activity first; waiting-for-a-reply first for the people who answer. */
export async function listTickets(
  user: SignedInUser,
  status: TicketStatus | null = null,
): Promise<TicketSummary[]> {
  const scope = visibleTo(user);
  if (!scope) return [];
  const rows = await db.supportTicket.findMany({
    where: { ...scope, ...(status ? { status } : {}) },
    orderBy: { lastMessageAt: "desc" },
    take: 200,
    select: summarySelect,
  });
  const list = rows.map(toSummary);
  if (user.role === "student") return list;
  return [
    ...list.filter((t) => t.status === "open"),
    ...list.filter((t) => t.status !== "open"),
  ];
}

/** How many questions are waiting for this person's answer. */
export async function countWaiting(user: SignedInUser): Promise<number> {
  const scope = visibleTo(user);
  if (!scope || user.role === "student") return 0;
  return db.supportTicket.count({ where: { ...scope, status: "open" } });
}

/** One question with its thread, if this person may see it. */
export async function getTicket(
  user: SignedInUser,
  code: string,
): Promise<TicketThread | null> {
  const scope = visibleTo(user);
  if (!scope || !/^TK-\d{6,}$/.test(code)) return null;
  const row = await db.supportTicket.findFirst({
    where: { ...scope, code },
    select: {
      ...summarySelect,
      id: true,
      studentUserId: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          authorName: true,
          authorRole: true,
          body: true,
          createdAt: true,
        },
      },
    },
  });
  if (!row) return null;
  return {
    ...toSummary(row),
    id: row.id,
    isOwner: user.role === "student" && user.id === row.studentUserId,
    thread: row.messages.map((message) => ({
      ...message,
      fromStudent: message.authorRole === "student",
    })),
  };
}
