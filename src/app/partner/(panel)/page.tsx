import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getSignedInUser } from "@/lib/auth/session";
import { getConsentText } from "@/lib/leads/consent";
import { listPartnerLeads } from "@/lib/partners/partner-leads";
import { shortlistNamesForLeads } from "@/lib/students/shortlist";
import { listDocumentsForLeads } from "@/lib/documents/documents";
import { PaymentLinks } from "@/components/payments/payment-links";
import { siteConfig } from "@/config/site";
import { formatRupees } from "@/lib/catalogue/format";
import { getLivePlans } from "@/lib/content/plans";
import { db } from "@/lib/db";
import { checkoutAvailable } from "@/lib/payments/availability";
import { paymentLinkPath } from "@/lib/payments/partner-link";
import {
  listApplicationsForLeads,
  listApplicationUniversities,
} from "@/lib/applications/applications";
import { ApplicationUniversities } from "@/components/applications/applications-editor";

import { AddStudentForm } from "./add-student-form";
import { LeadRow } from "./lead-row";

export const metadata: Metadata = { title: "Lead Sheet" };

const dateOnly = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

/** Today's date in India, as yyyy-mm-dd, for "is this follow-up overdue?". */
function todayInIndia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}

/**
 * The Lead Sheet (PRT-07): one list of the students this partner is working,
 * and nothing else — no tabs, no other partners' leads, no export.
 */
export default async function PartnerLeadSheetPage() {
  // Checked here as well as in the layout: a layout isn't re-run on
  // client-side navigation.
  const user = await getSignedInUser();
  if (!user || user.role !== "partner") redirect("/partner/login");

  const [rows, consentText] = await Promise.all([
    listPartnerLeads(user.id),
    getConsentText("partner_added_student", "en"),
  ]);
  // What each student saved in My colleges: where the next call can start.
  const codes = rows.map((row) => row.code);
  const [saved, applications, universities, docs, profile, plans] =
    await Promise.all([
      shortlistNamesForLeads(codes),
      listApplicationsForLeads(codes),
      listApplicationUniversities(),
      listDocumentsForLeads(codes),
      db.partnerProfile.findUnique({
        where: { userId: user.id },
        select: { code: true },
      }),
      // Payment links only when students can actually pay online.
      checkoutAvailable() ? getLivePlans("en") : [],
    ]);
  const base = siteConfig.url.replace(/\/$/, "");
  const links = profile
    ? plans.map((plan) => ({
        plan: plan.name,
        price: formatRupees(plan.priceRupees),
        url: `${base}${paymentLinkPath(plan.slug, profile.code)}`,
      }))
    : [];

  const today = todayInIndia();
  const newCount = rows.filter((row) => row.isNew).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Your students</h1>
          <p className="mt-1 text-sm text-gray-600">
            {rows.length} {rows.length === 1 ? "student" : "students"}
            {newCount > 0 ? ` · ${newCount} new` : ""}
          </p>
        </div>
        {consentText && <AddStudentForm consentText={consentText} />}
      </div>

      {links.length > 0 && (
        <details className="mt-4 rounded-lg border border-gray-200 bg-surface-alt p-3">
          <summary className="cursor-pointer text-sm font-semibold text-primary-700">
            Payment links: send a student a plan to buy
          </summary>
          <p className="mt-2 text-xs text-gray-600">
            A student who buys through your link is your sale. A student who
            already has another partner stays with them.
          </p>
          <div className="mt-3">
            <PaymentLinks links={links} />
          </div>
        </details>
      )}

      {rows.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="font-semibold text-ink">No students yet</p>
          <p className="mt-1 text-gray-600">
            Students the office gives you will appear here, newest first.
          </p>
        </div>
      ) : (
        <ApplicationUniversities universities={universities}>
          <ul className="mt-6 grid gap-3">
            {rows.map((row) => {
              const followUp = row.nextFollowUpAt
                ? new Intl.DateTimeFormat("en-CA", {
                    timeZone: "Asia/Kolkata",
                  }).format(row.nextFollowUpAt)
                : "";
              return (
                <LeadRow
                  key={row.code}
                  row={{
                    code: row.code,
                    name: row.name,
                    phoneLabel: row.phoneLabel,
                    ownStudent: row.ownStudent,
                    isNew: row.isNew,
                    phoneVerified: row.phoneVerified,
                    paidPlan: row.paidPlan,
                    savedColleges: saved.get(row.code) ?? [],
                    documents: (docs.get(row.code) ?? []).map((doc) => ({
                      id: doc.id,
                      type: doc.type,
                      fileName: doc.fileName,
                      sizeBytes: doc.sizeBytes,
                      uploadedOn: dateOnly.format(doc.createdAt),
                      verified: doc.verified,
                    })),
                    applications: (applications.get(row.code) ?? []).map(
                      (application) => ({
                        id: application.id,
                        universityName: application.universityName,
                        courseText: application.courseText,
                        status: application.status,
                        note: application.note,
                      }),
                    ),
                    status: row.status,
                    course: row.course,
                    city: row.city,
                    percentage: row.percentage,
                    academics: row.academics,
                    followUp,
                    followUpLabel: row.nextFollowUpAt
                      ? dateOnly.format(row.nextFollowUpAt)
                      : null,
                    overdue: followUp !== "" && followUp < today,
                    lastRemark: row.lastRemark,
                    enquiryCount: row.enquiryCount,
                  }}
                />
              );
            })}
          </ul>
        </ApplicationUniversities>
      )}
    </div>
  );
}
