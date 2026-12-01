import {
  BellRing,
  PhoneCall,
  Sparkles,
  UserPlus,
  UsersRound,
} from "lucide-react";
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
import { firstNameOf, greetingInIndia } from "@/lib/greeting";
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

/** A date in India as yyyy-mm-dd, so dates compare as plain text. */
const isoDayInIndia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
});

/** Today's date in India, as yyyy-mm-dd, for "is this follow-up overdue?". */
function todayInIndia(): string {
  return isoDayInIndia.format(new Date());
}

/** How a partner works a student, shown while their list is still empty. */
const FIRST_STEPS = [
  { icon: UsersRound, text: "The office gives you a student" },
  { icon: PhoneCall, text: "Call or WhatsApp them in one tap" },
  { icon: BellRing, text: "Save the status and the next follow-up" },
];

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
  // Today's follow-ups and any that were missed.
  const dueCount = rows.filter(
    (row) =>
      row.nextFollowUpAt && isoDayInIndia.format(row.nextFollowUpAt) <= today,
  ).length;
  const firstName = firstNameOf(user.name);
  // The partner's own numbers only, straight from their list (TRUST-04).
  const stats = [
    { label: rows.length === 1 ? "Student" : "Students", value: rows.length },
    { label: "New", value: newCount },
    { label: "Follow-ups due", value: dueCount, alert: dueCount > 0 },
  ];

  return (
    <div>
      <section className="relative isolate overflow-hidden rounded-2xl p-5 text-white shadow-xl bg-hero sm:p-7">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-10 -z-10 size-56 rounded-full bg-gold-400/15 blur-3xl"
        />
        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-gold-300">
          <Sparkles aria-hidden="true" className="size-4" />
          {greetingInIndia()}
          {firstName ? `, ${firstName}` : ""}
        </p>
        {/* White: headings are navy by default (globals.css). */}
        <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          Your students
        </h1>
        <dl className="mt-5 grid grid-cols-3 gap-2 sm:max-w-lg sm:gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className={`rounded-xl border px-3 py-2.5 backdrop-blur-sm ${
                stat.alert
                  ? "border-gold-300/60 bg-gold-400/20"
                  : "border-white/15 bg-white/10"
              }`}
            >
              <dd className="text-2xl leading-none font-bold text-white">
                {stat.value}
              </dd>
              <dt className="mt-1.5 text-xs text-primary-100">{stat.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 [&>form]:w-full">
        <p className="text-sm text-gray-600">
          New students first, then the soonest follow-up.
        </p>
        {consentText && <AddStudentForm consentText={consentText} />}
      </div>

      {links.length > 0 && (
        <details className="mt-4 rounded-lg border border-gray-200 bg-surface-alt p-3">
          <summary className="cursor-pointer py-2 text-sm font-semibold text-primary-700">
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
        <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
            <UsersRound aria-hidden="true" className="size-7" />
          </span>
          <p className="mt-4 text-lg font-semibold text-ink">No students yet</p>
          <p className="mt-1 text-gray-600">
            Students the office gives you will appear here, newest first.
          </p>
          <ol className="mx-auto mt-8 grid max-w-2xl gap-3 text-start sm:grid-cols-3">
            {FIRST_STEPS.map(({ icon: Icon, text }, index) => (
              <li
                key={text}
                className="flex items-center gap-3 rounded-xl bg-surface-alt p-3 text-sm text-gray-700"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-primary-700 shadow-xs">
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span>
                  <span className="sr-only">Step {index + 1}: </span>
                  {text}
                </span>
              </li>
            ))}
          </ol>
          {consentText && (
            <p className="mt-6 inline-flex items-center gap-1.5 text-sm text-gray-500">
              <UserPlus aria-hidden="true" className="size-4" />
              Found a student yourself? Use &ldquo;+ Add student&rdquo; above.
            </p>
          )}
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
