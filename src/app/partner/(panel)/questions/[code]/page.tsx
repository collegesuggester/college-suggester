import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { StaffTicketDetail } from "@/components/support/staff-tickets";
import { getSignedInUser } from "@/lib/auth/session";
import { getTicket } from "@/lib/support/tickets";

export const metadata: Metadata = { title: "Question" };

export default async function PartnerTicketPage({
  params,
}: PageProps<"/partner/questions/[code]">) {
  const user = await getSignedInUser();
  if (!user || user.role !== "partner") redirect("/partner/login");
  const ticket = await getTicket(user, (await params).code);
  if (!ticket) notFound();
  return <StaffTicketDetail ticket={ticket} base="/partner/questions" />;
}
