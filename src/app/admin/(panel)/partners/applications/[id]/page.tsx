import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/contact";
import { getApplication } from "@/lib/partners/admin-partners";

import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Partner application" };

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-800">{children ?? "—"}</dd>
    </div>
  );
}

export default async function AdminApplicationPage({
  params,
}: PageProps<"/admin/partners/applications/[id]">) {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "partners.manage")) notFound();

  const { id } = await params;
  const application = await getApplication(id);
  if (!application) notFound();

  const decided =
    application.status === "approved" || application.status === "rejected";

  return (
    <div>
      <Link
        href="/admin/partners"
        className="text-sm text-primary-700 hover:underline"
      >
        ← All applications
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{application.name}</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            Applied {dateTime.format(application.createdAt)}
          </p>
        </div>
        <Badge
          tone={
            application.status === "approved"
              ? "green"
              : application.status === "on_hold"
                ? "amber"
                : application.status === "rejected"
                  ? "gray"
                  : "blue"
          }
          dot
        >
          {application.status.replace("_", " ")}
        </Badge>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Fact label="Mobile">{formatPhone(application.phone)}</Fact>
            <Fact label="Email">{application.email}</Fact>
            <Fact label="City">
              {[application.city, application.stateName]
                .filter(Boolean)
                .join(", ")}
            </Fact>
            <Fact label="Qualification">{application.qualification}</Fact>
            <Fact label="Experience">
              {application.experienceYears === null
                ? null
                : `${application.experienceYears} years`}
            </Fact>
            <Fact label="Students a year">{application.studentsPerYear}</Fact>
            <Fact label="Streams">
              {application.streams.length > 0
                ? application.streams.join(", ").replace(/-/g, " ")
                : null}
            </Fact>
            <Fact label="Languages">
              {application.languages.length > 0
                ? application.languages.join(", ")
                : null}
            </Fact>
            <Fact label="Availability">
              {application.availability?.replace("-", " ")}
            </Fact>
            <Fact label="Organisation">{application.organisation}</Fact>
            <Fact label="LinkedIn">
              {application.linkedinUrl ? (
                <a
                  href={application.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary-700 underline"
                >
                  Profile
                </a>
              ) : null}
            </Fact>
          </dl>

          {application.universitiesWorkedWith && (
            <div className="mt-4">
              <p className="text-xs text-gray-500">Universities worked with</p>
              <p className="mt-0.5 text-sm text-gray-800">
                {application.universitiesWorkedWith}
              </p>
            </div>
          )}

          <div className="mt-6 border-t border-gray-100 pt-4">
            <p className="text-xs text-gray-500">
              Consent given {dateTime.format(application.consentAt)}
            </p>
            <p className="mt-1 text-sm text-gray-700">
              {application.consentText.text}
            </p>
          </div>
        </section>

        <section className="grid gap-4 self-start rounded-lg border border-gray-200 bg-white p-4">
          <dl className="grid gap-3">
            <Fact label="Documents">
              {application.documentsVerified
                ? `Verified by ${application.documentsVerifiedBy?.name ?? "—"}${
                    application.documentsVerifiedAt
                      ? `, ${dateTime.format(application.documentsVerifiedAt)}`
                      : ""
                  }`
                : "Not checked yet — PAN, ID proof and signed agreement"}
            </Fact>
            {application.reviewedBy && (
              <Fact label="Last reviewed">
                {application.reviewedBy.name}
                {application.reviewedAt
                  ? `, ${dateTime.format(application.reviewedAt)}`
                  : ""}
              </Fact>
            )}
            {application.rejectionReason && (
              <Fact label="Rejected because">
                {application.rejectionReason}
              </Fact>
            )}
            {application.adminNotes && (
              <Fact label="Notes">{application.adminNotes}</Fact>
            )}
            {application.partnerProfile && (
              <Fact label="Partner">
                <Link
                  href={`/admin/partners/${application.partnerProfile.code}`}
                  className="text-primary-700 underline"
                >
                  {application.partnerProfile.code}
                </Link>
              </Fact>
            )}
          </dl>

          <ReviewForm
            id={application.id}
            documentsVerified={application.documentsVerified}
            decided={decided}
          />
        </section>
      </div>
    </div>
  );
}
