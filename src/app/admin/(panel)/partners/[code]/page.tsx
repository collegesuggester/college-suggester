import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { partnerDeleteBlocker } from "@/lib/leads/lead-removal";
import {
  getPartnerByCode,
  listAssignablePartners,
} from "@/lib/partners/admin-partners";

import { DeletePartnerForm, MoveLeadsSection } from "./removal-forms";
import { SuspendForm } from "./suspend-form";

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export async function generateMetadata({
  params,
}: PageProps<"/admin/partners/[code]">): Promise<Metadata> {
  const { code } = await params;
  return { title: code };
}

export default async function AdminPartnerPage({
  params,
}: PageProps<"/admin/partners/[code]">) {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "partners.manage")) notFound();

  const { code } = await params;
  const partner = await getPartnerByCode(code);
  if (!partner) notFound();

  const suspended = partner.user.status !== "active";
  const otherPartners = (await listAssignablePartners()).filter(
    (option) => option.userId !== partner.user.id,
  );
  const deleteBlocker = partnerDeleteBlocker({
    assignedLeads: partner.user._count.assignedLeads,
    addedLeads: partner.user._count.addedLeads,
    assignmentHistory: partner.user._count.leadAssignments,
    contactTaps: partner.user._count.contactEvents,
    everSignedIn: partner.user.lastLoginAt !== null,
  });

  return (
    <div>
      <Link
        href="/admin/partners"
        className="text-sm text-primary-700 hover:underline"
      >
        ← All partners
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{partner.user.name}</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {partner.code} · {partner.user.email} · partner since{" "}
            {dateTime.format(partner.createdAt)}
          </p>
        </div>
        {suspended ? (
          <Badge tone="gray" dot>
            Suspended
          </Badge>
        ) : (
          <Badge tone="green" dot>
            Active
          </Badge>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-gray-500">Leads held now</dt>
              <dd className="mt-0.5 text-2xl font-bold text-ink">
                {partner.user._count.assignedLeads}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Call / WhatsApp taps</dt>
              <dd className="mt-0.5 text-2xl font-bold text-ink">
                {partner.user._count.contactEvents}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Last signed in</dt>
              <dd className="mt-0.5 text-sm text-gray-800">
                {partner.user.lastLoginAt
                  ? dateTime.format(partner.user.lastLoginAt)
                  : "Never"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Languages</dt>
              <dd className="mt-0.5 text-sm text-gray-800">
                {partner.languages.length > 0
                  ? partner.languages.join(", ")
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Password</dt>
              <dd className="mt-0.5 text-sm text-gray-800">
                {partner.user.mustChangePassword
                  ? "Still the temporary one"
                  : "Chosen by the partner"}
              </dd>
            </div>
          </dl>

          {suspended && partner.suspendedReason && (
            <p className="mt-6 rounded-md bg-gray-50 p-3 text-sm text-gray-700">
              Suspended{" "}
              {partner.suspendedAt ? dateTime.format(partner.suspendedAt) : ""}:{" "}
              {partner.suspendedReason}
            </p>
          )}

          {suspended && partner.user._count.assignedLeads > 0 && (
            <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              This partner still holds {partner.user._count.assignedLeads}{" "}
              leads. Move them so no student is left waiting (see “Their leads”
              on the right).
            </p>
          )}

          {partner.applicationId && (
            <p className="mt-6 text-sm">
              <Link
                href={`/admin/partners/applications/${partner.applicationId}`}
                className="text-primary-700 underline"
              >
                Their original application
              </Link>
            </p>
          )}
        </section>

        <section className="self-start rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="text-sm font-semibold tracking-wide text-gray-500 uppercase">
            Access
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            {suspended
              ? "They can't sign in. Reactivating lets them back in with their existing password."
              : "Suspending signs them out everywhere at once and stops them signing in."}
          </p>
          <div className="mt-4">
            <SuspendForm code={partner.code} suspended={suspended} />
          </div>
        </section>

        <MoveLeadsSection
          code={partner.code}
          held={partner.user._count.assignedLeads}
          partners={otherPartners}
        />

        <section
          aria-labelledby="delete-heading"
          className="self-start rounded-lg border border-gray-200 bg-white p-4"
        >
          <h2
            id="delete-heading"
            className="text-sm font-semibold tracking-wide text-gray-500 uppercase"
          >
            Delete the account
          </h2>
          <div className="mt-3">
            <DeletePartnerForm code={partner.code} blocker={deleteBlocker} />
          </div>
        </section>
      </div>
    </div>
  );
}
