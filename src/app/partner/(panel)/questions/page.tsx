import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StaffTicketList } from "@/components/support/staff-tickets";
import { getSignedInUser } from "@/lib/auth/session";
import { listTickets } from "@/lib/support/tickets";

export const metadata: Metadata = { title: "Questions" };

/** Questions from this partner's own students, waiting ones first (R12). */
export default async function PartnerQuestionsPage() {
  const user = await getSignedInUser();
  if (!user || user.role !== "partner") redirect("/partner/login");
  const tickets = await listTickets(user);
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-xl font-bold">Questions from your students</h1>
        <p className="mt-1 text-sm text-gray-600">
          Your students ask these from their dashboard. Answer here: they see
          your answer with your name.
        </p>
      </div>
      <StaffTicketList
        tickets={tickets}
        base="/partner/questions"
        empty="No questions from your students yet."
      />
    </div>
  );
}
