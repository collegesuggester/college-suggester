import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StaffTicketDetail } from "@/components/support/staff-tickets";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getTicket } from "@/lib/support/tickets";

export const metadata: Metadata = { title: "Student question" };

export default async function AdminTicketPage({
  params,
}: PageProps<"/admin/support/[code]">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.read")) {
    notFound();
  }
  const ticket = await getTicket(user, (await params).code);
  if (!ticket) notFound();
  return <StaffTicketDetail ticket={ticket} base="/admin/support" />;
}
