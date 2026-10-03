import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StaffTicketList } from "@/components/support/staff-tickets";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { listTickets } from "@/lib/support/tickets";

export const metadata: Metadata = { title: "Student questions" };

/** Every student's questions, waiting-for-a-reply first (R12). Admins. */
export default async function AdminSupportPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.read")) {
    notFound();
  }
  const tickets = await listTickets(user);
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-xl font-bold">Student questions</h1>
        <p className="mt-1 max-w-3xl text-sm text-gray-600">
          Questions students ask from their dashboard. Their mentor is told
          first; questions from students with no mentor come to the office.
          Anyone here can answer.
        </p>
      </div>
      <StaffTicketList
        tickets={tickets}
        base="/admin/support"
        empty="No questions yet."
      />
    </div>
  );
}
