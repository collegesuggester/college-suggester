import { UserCog } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { STAFF_ROLE_LABELS } from "@/lib/auth/staff-schema";
import { db } from "@/lib/db";

import { CreateStaffForm, StatusButton } from "./staff-forms";

export const metadata: Metadata = { title: "Staff accounts" };

const when = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/** Who can sign in to this panel (A21). Super Admin only. */
export default async function UsersPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "users.manage")) {
    notFound();
  }

  const staff = await db.user.findMany({
    where: { role: { in: ["super_admin", "admin", "content_editor"] } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      lastLoginAt: true,
    },
  });

  return (
    <div className="grid max-w-4xl gap-6">
      <PageHeader
        icon={UserCog}
        title="Staff accounts"
        description="Everyone who can sign in to this panel. A new account gets a temporary password, shown once, and must choose their own at first sign-in. Partners are managed under Partners."
      />

      <ul className="grid gap-2">
        {staff.map((member) => (
          <li
            key={member.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3"
          >
            <div className="min-w-0">
              <p className="font-medium text-ink">
                {member.name}{" "}
                <Badge tone="blue">
                  {STAFF_ROLE_LABELS[member.role] ?? member.role}
                </Badge>{" "}
                {member.status === "suspended" && (
                  <Badge tone="gray">Suspended</Badge>
                )}
              </p>
              <p className="text-sm text-gray-600">
                {member.email} · last signed in{" "}
                {member.lastLoginAt ? when.format(member.lastLoginAt) : "never"}
              </p>
            </div>
            {member.id !== user.id && member.role !== "super_admin" && (
              <StatusButton
                id={member.id}
                name={member.name}
                suspended={member.status === "suspended"}
              />
            )}
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="add-staff"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h2 id="add-staff" className="mb-3 font-heading font-semibold text-ink">
          Add a staff account
        </h2>
        <CreateStaffForm />
      </section>
    </div>
  );
}
