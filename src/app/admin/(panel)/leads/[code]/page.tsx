import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { PhoneIcon } from "@/components/icons/phone-icon";
import { Badge } from "@/components/ui/badge";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { buttonVariants } from "@/components/ui/button";
import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatFee, formatRupees } from "@/lib/catalogue/format";
import { formatPhone, telHref, whatsAppHref } from "@/lib/contact";
import { getLeadForAdmin } from "@/lib/leads/admin-leads";
import { isLeadStatus, LEAD_STATUS_LABELS } from "@/lib/leads/lead-status";
import { listAssignablePartners } from "@/lib/partners/admin-partners";
import {
  isOrderStatus,
  ORDER_STATUS_LABELS,
} from "@/lib/payments/admin-filters";
import { listOrdersForLead } from "@/lib/payments/payment-lists";
import { paiseToRupees } from "@/lib/payments/rules";
import { LeadOrders } from "@/components/payments/lead-orders";
import { getLivePlans } from "@/lib/content/plans";
import { todayInIndia } from "@/lib/catalogue/university-schema";
import { isOfflineMethod, OFFLINE_METHOD_LABELS } from "@/lib/payments/offline";
import {
  isRefundable,
  paiseToInput,
  refundablePaise,
  refundLine,
} from "@/lib/payments/refund-rules";
import { shortlistNamesForLeads } from "@/lib/students/shortlist";
import { boardLabel, streamLabel } from "@/lib/students/academics";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { listDocumentsForLeads } from "@/lib/documents/documents";
import {
  ApplicationsEditor,
  ApplicationUniversities,
} from "@/components/applications/applications-editor";
import {
  listApplicationsForLeads,
  listApplicationUniversities,
} from "@/lib/applications/applications";

import {
  leadRemovalOptions,
  spamDeleteBlocker,
} from "@/lib/leads/lead-removal";

import { AssignForm } from "../../assign-form";
import { RemoveLeadPanel } from "../remove-forms";
import { WorkLeadForm } from "./work-lead-form";

/** "Paid", not "subscription_purchased". */
function statusLabel(status: string | null): string {
  if (!status) return "—";
  return isLeadStatus(status) ? LEAD_STATUS_LABELS[status] : status;
}

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const dateOnly = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

export async function generateMetadata({
  params,
}: PageProps<"/admin/leads/[code]">): Promise<Metadata> {
  const { code } = await params;
  return { title: code };
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-800">{children ?? "—"}</dd>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <h2 className="text-sm font-semibold tracking-wide text-gray-500 uppercase">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/**
 * One lead, as a counsellor needs it before picking up the phone: who they
 * are, what they asked for, where they came from, and everything that has
 * happened since.
 */
export default async function AdminLeadPage({
  params,
}: PageProps<"/admin/leads/[code]">) {
  const user = await getSignedInUser();
  // Checked here as well as in the layout: a layout is not re-run on
  // client-side navigation, and partners hold "leads.read" for their own leads.
  if (!user || !isStaff(user.role) || !can(user.role, "leads.read")) {
    notFound();
  }

  const { code } = await params;
  const lead = await getLeadForAdmin(code);
  if (!lead) {
    notFound();
  }

  const canWrite = can(user.role, "leads.write");
  const canManagePayments = can(user.role, "payments.manage");
  const [partners, orders, shortlists, applications, universities, docs] =
    await Promise.all([
      can(user.role, "leads.assign") ? listAssignablePartners() : [],
      // Money is for admins only (PAY), not everyone who can read leads.
      can(user.role, "payments.read") ? listOrdersForLead(lead.code) : null,
      shortlistNamesForLeads([lead.code]),
      listApplicationsForLeads([lead.code]),
      canWrite ? listApplicationUniversities() : [],
      // Personal documents: admins only, like every lead (not editors).
      user.role === "admin" || user.role === "super_admin"
        ? listDocumentsForLeads([lead.code])
        : null,
    ]);
  const plans = canManagePayments ? await getLivePlans("en") : [];
  const savedColleges = shortlists.get(lead.code) ?? [];

  const call = telHref(lead.phone);
  const whatsApp = whatsAppHref(lead.whatsappPhone ?? lead.phone);
  const budget =
    lead.budgetMax === null
      ? null
      : `${lead.budgetMin === null ? "" : `${formatFee(lead.budgetMin)} – `}${formatFee(lead.budgetMax)}`;

  return (
    <div>
      <Link href="/admin" className="text-sm text-primary-700 hover:underline">
        ← All leads
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">
            {lead.name}
            {lead.phoneVerified && (
              <span className="ms-3 align-middle">
                <Badge tone="green">Verified number</Badge>
              </span>
            )}
            {lead.archived && (
              <span className="ms-3 align-middle text-sm font-medium text-gray-500">
                {lead.anonymised ? "Erased" : "Archived"}
              </span>
            )}
          </h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {lead.code} · added {dateTime.format(lead.createdAt)}
            {lead.enquiryCount > 1 && (
              <span className="ms-2 text-amber-800">
                Enquired {lead.enquiryCount}× — last{" "}
                {dateTime.format(lead.lastEnquiredAt)}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {call && (
            <a href={call} className={buttonVariants({ variant: "outline" })}>
              <PhoneIcon className="size-[18px]" />
              {formatPhone(lead.phone)}
            </a>
          )}
          {whatsApp && (
            <a
              href={whatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "whatsapp" })}
            >
              <WhatsAppIcon className="size-[18px]" />
              WhatsApp
            </a>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-4">
          {can(user.role, "leads.write") ? (
            <Panel title="Work this lead">
              <WorkLeadForm
                code={lead.code}
                status={lead.status}
                followUp={
                  lead.nextFollowUpAt
                    ? lead.nextFollowUpAt.toISOString().slice(0, 10)
                    : ""
                }
              />
            </Panel>
          ) : null}

          <Panel title="What the student asked for">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Fact label="Course">{lead.course}</Fact>
              <Fact label="City">{lead.city}</Fact>
              <Fact label="State">{lead.state}</Fact>
              <Fact label="Class 10 %">
                {lead.class10Percentage === null
                  ? null
                  : `${lead.class10Percentage}%`}
              </Fact>
              <Fact label="Class 12 %">
                {lead.percentage === null ? null : `${lead.percentage}%`}
              </Fact>
              <Fact label="Stream">{streamLabel(lead.class12Stream)}</Fact>
              <Fact label="Board">{boardLabel(lead.class12Board)}</Fact>
              <Fact label="Passing class 12">{lead.passingYear}</Fact>
              <Fact label="Budget">{budget}</Fact>
              <Fact label="Entrance exam">
                {lead.entranceExam}
                {lead.entranceRank !== null &&
                  ` · rank ${lead.entranceRank.toLocaleString("en-IN")}`}
              </Fact>
              <Fact label="Class / qualification">
                {lead.classQualification?.replace(/-/g, " ")}
              </Fact>
              <Fact label="Language used">{lead.locale}</Fact>
              <Fact label="Email">{lead.email}</Fact>
            </dl>
          </Panel>

          <Panel title="History">
            {lead.activities.length === 0 ? (
              <p className="text-sm text-gray-600">
                Nothing has happened yet beyond the enquiry itself.
              </p>
            ) : (
              <ol className="grid gap-3">
                {lead.activities.map((activity) => (
                  <li
                    key={activity.id}
                    className="border-s-2 border-gray-200 ps-3"
                  >
                    <p className="text-sm text-gray-800">
                      {activity.type === "status_change"
                        ? `Status: ${statusLabel(activity.fromStatus)} → ${statusLabel(activity.toStatus)}`
                        : (activity.note ?? activity.type.replace(/_/g, " "))}
                    </p>
                    {/* Why the status changed, e.g. "Paid for Standard online (ORD-…)". */}
                    {activity.type === "status_change" && activity.note && (
                      <p className="text-sm text-gray-600">{activity.note}</p>
                    )}
                    <p className="mt-0.5 text-xs text-gray-500">
                      {activity.actorName ?? "Website"} ·{" "}
                      {dateTime.format(activity.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          {canWrite && (
            <Panel title="Applications">
              <ApplicationUniversities universities={universities}>
                <ApplicationsEditor
                  leadCode={lead.code}
                  applications={applications.get(lead.code) ?? []}
                />
              </ApplicationUniversities>
            </Panel>
          )}

          {docs && (
            <Panel title="Documents">
              <DocumentsPanel
                documents={(docs.get(lead.code) ?? []).map((doc) => ({
                  id: doc.id,
                  type: doc.type,
                  fileName: doc.fileName,
                  sizeBytes: doc.sizeBytes,
                  uploadedOn: dateTime.format(doc.createdAt),
                  verified: doc.verified,
                }))}
              />
            </Panel>
          )}

          {savedColleges.length > 0 && (
            <Panel title="Saved colleges">
              <p className="mb-2 text-xs text-gray-500">
                Saved by the student in My colleges, newest first.
              </p>
              <ul className="grid gap-1 text-sm text-gray-800">
                {savedColleges.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </Panel>
          )}

          {orders && (canManagePayments || orders.length > 0) && (
            <Panel title="Orders">
              <LeadOrders
                leadCode={lead.code}
                canManage={canManagePayments}
                hasPartner={lead.assignedPartnerName !== null}
                plans={plans.map((plan) => ({
                  slug: plan.slug,
                  name: plan.name,
                  priceRupees: plan.priceRupees,
                }))}
                today={todayInIndia()}
                orders={orders.map((order) => ({
                  code: order.code,
                  statusLabel: isOrderStatus(order.status)
                    ? ORDER_STATUS_LABELS[order.status]
                    : order.status,
                  paid:
                    order.status === "paid" ||
                    order.status === "partially_refunded",
                  planName: order.planName,
                  amount: formatRupees(paiseToRupees(order.amountPaise)),
                  when: order.paidAt
                    ? `Paid ${dateTime.format(order.paidAt)}`
                    : `Ordered ${dateTime.format(order.createdAt)}`,
                  how:
                    order.gateway === "offline"
                      ? `Offline${order.method && isOfflineMethod(order.method) ? `, ${OFFLINE_METHOD_LABELS[order.method].toLowerCase()}` : ""}`
                      : order.method,
                  creditedPartner: order.creditedPartner,
                  subscriptionStatus: order.subscriptionStatus,
                  refundLines: order.refunds.map((refund) =>
                    refundLine(refund, (date) => dateTime.format(date)),
                  ),
                  refundableRupees:
                    isRefundable(order.status) && refundablePaise(order) > 0
                      ? paiseToInput(refundablePaise(order))
                      : null,
                  offline: order.gateway === "offline",
                  hasReceipt: order.paidAt !== null,
                }))}
              />
              {orders.length > 0 && (
                <Link
                  href={`/admin/payments?q=${lead.code}`}
                  className="mt-3 inline-block text-sm text-primary-700 hover:underline"
                >
                  See in Payments
                </Link>
              )}
            </Panel>
          )}

          <Panel title="Enquiries">
            <ol className="grid gap-3">
              {lead.enquiries.map((enquiry) => (
                <li key={enquiry.id} className="text-sm">
                  <p className="text-gray-800">
                    {enquiry.formType.replace(/_/g, " ")} ·{" "}
                    {dateTime.format(enquiry.occurredAt)}
                  </p>
                  {enquiry.sourcePage && (
                    <p className="mt-0.5 text-xs text-gray-500">
                      from {enquiry.sourcePage}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="grid gap-4 self-start">
          <Panel title="Where they came from">
            <dl className="grid gap-3">
              <Fact label="Channel">
                {lead.sourceChannel.replace(/_/g, " ")}
              </Fact>
              <Fact label="How it arrived">
                {lead.origin.replace(/_/g, " ")}
              </Fact>
              <Fact label="Campaign">{lead.campaign}</Fact>
              <Fact label="utm_source / medium">
                {lead.utmSource
                  ? `${lead.utmSource} / ${lead.utmMedium ?? "—"}`
                  : null}
              </Fact>
              <Fact label="First page">{lead.firstSourcePage}</Fact>
              <Fact label="Referrer">{lead.referrer}</Fact>
            </dl>
          </Panel>

          <Panel title="Counsellor">
            <dl className="grid gap-3">
              <Fact label="Assigned to">
                {lead.assignedPartnerName ?? "Not assigned yet"}
              </Fact>
              <Fact label="Next follow-up">
                {lead.nextFollowUpAt
                  ? dateOnly.format(lead.nextFollowUpAt)
                  : null}
              </Fact>
              <Fact label="Latest remark">{lead.lastRemark}</Fact>
            </dl>
            {can(user.role, "leads.assign") && (
              <div className="mt-4 border-t border-gray-100 pt-4">
                <AssignForm codes={[lead.code]} partners={partners} />
              </div>
            )}
          </Panel>

          {can(user.role, "leads.import") && (
            <Panel title="Remove this lead">
              <RemoveLeadPanel
                code={lead.code}
                archived={lead.archived}
                anonymised={lead.anonymised}
                canDeleteAsSpam={leadRemovalOptions(lead).deleteAsSpam}
                spamBlocker={spamDeleteBlocker(lead)}
              />
            </Panel>
          )}

          {/* DPDP evidence: the exact words this student agreed to. */}
          <Panel title="Consent">
            <p className="text-xs text-gray-500">
              Agreed {dateTime.format(lead.consentAt)}
            </p>
            <p className="mt-2 text-sm text-gray-700">{lead.consentText}</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
