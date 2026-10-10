"use client";

import { useActionState, useState, useTransition, useRef } from "react";

import { PhoneIcon } from "@/components/icons/phone-icon";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import {
  ApplicationsEditor,
  type EditorApplication,
} from "@/components/applications/applications-editor";
import {
  DocumentsPanel,
  type PanelDocument,
} from "@/components/documents/documents-panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUSES,
  type LeadStatus,
} from "@/lib/leads/lead-status";
import {
  updateLead,
  type UpdateLeadState,
} from "@/lib/leads/update-lead-action";
import { revealContact } from "@/lib/partners/contact-action";

type Row = {
  code: string;
  name: string;
  phoneLabel: string | null;
  ownStudent: boolean;
  isNew: boolean;
  phoneVerified: boolean;
  paidPlan: {
    name: string;
    dedicatedMentor: boolean;
    yourSale: boolean;
  } | null;
  /** Universities the student saved in My colleges, newest first. */
  savedColleges: string[];
  applications: EditorApplication[];
  documents: PanelDocument[];
  status: LeadStatus;
  course: string | null;
  city: string | null;
  percentage: number | null;
  /** Marks and exams the student added, in one line; "" when none. */
  academics: string;
  followUp: string;
  followUpLabel: string | null;
  overdue: boolean;
  lastRemark: string | null;
  enquiryCount: number;
};

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

/**
 * One student in the Lead Sheet (PRT-08…12, 14, 16).
 *
 * Call and WhatsApp don't carry the number in the page: tapping asks the
 * server for it, and the server records the tap first. Status, remark and
 * next follow-up are edited right in the row — no separate page to open.
 */
export function LeadRow({ row }: { row: Row }) {
  const [editing, setEditing] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contacting, startContact] = useTransition();

  const [state, formAction, saving] = useActionState<UpdateLeadState, FormData>(
    updateLead,
    { status: "idle" },
  );
  // A refused save keeps the remark; a saved one clears the box.
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (result) => result.status === "saved");

  function contact(channel: "call" | "whatsapp") {
    setContactError(null);
    startContact(async () => {
      const result = await revealContact(row.code, channel);
      if (!result.ok) {
        setContactError(result.message);
        return;
      }
      if (channel === "whatsapp") {
        window.open(result.href, "_blank", "noopener,noreferrer");
      } else {
        window.location.href = result.href;
      }
    });
  }

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
            {row.name}
            {row.isNew && <Badge tone="solid">NEW</Badge>}
            {row.paidPlan && (
              <Badge tone="solid-green">
                Paid · {row.paidPlan.name}
                {row.paidPlan.yourSale && " · your sale"}
              </Badge>
            )}
            {row.paidPlan?.dedicatedMentor && (
              <Badge tone="indigo">Dedicated Mentor</Badge>
            )}
            {row.phoneVerified && <Badge tone="green">Verified number</Badge>}
            {row.ownStudent && <Badge tone="violet">Your student</Badge>}
            {row.enquiryCount > 1 && <Badge tone="amber">Enquired again</Badge>}
          </p>
          <p className="mt-0.5 text-sm text-gray-600 tabular-nums">
            {row.phoneLabel ?? "No number"}
            <span className="ms-2 text-xs text-gray-400">{row.code}</span>
          </p>
        </div>

        <Badge tone={row.status === "new" ? "blue" : "gray"} dot>
          {LEAD_STATUS_LABELS[row.status]}
        </Badge>
      </div>

      <p className="mt-2 text-sm text-gray-700">
        {[
          row.course,
          row.city,
          row.percentage === null ? null : `${row.percentage}%`,
        ]
          .filter(Boolean)
          .join(" · ") || "No course or city given"}
      </p>
      {row.academics && (
        <p className="mt-1 text-sm text-gray-700">
          <span className="font-medium">Marks: </span>
          {row.academics}
        </p>
      )}

      {row.followUpLabel && (
        <p
          className={`mt-1 text-sm ${row.overdue ? "font-semibold text-red-700" : "text-gray-600"}`}
        >
          {row.overdue ? "Overdue: " : "Follow up: "}
          {row.followUpLabel}
        </p>
      )}
      {row.savedColleges.length > 0 && (
        <p className="mt-1 text-sm text-gray-700">
          <span className="font-medium">Saved colleges: </span>
          {row.savedColleges.slice(0, 5).join(", ")}
          {row.savedColleges.length > 5 &&
            ` and ${row.savedColleges.length - 5} more`}
        </p>
      )}
      {row.lastRemark && (
        <p className="mt-1 text-sm text-gray-500">
          &ldquo;{row.lastRemark}&rdquo;
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => contact("call")}
          disabled={contacting}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <PhoneIcon className="size-[18px]" />
          Call
        </button>
        <button
          type="button"
          onClick={() => contact("whatsapp")}
          disabled={contacting}
          className={buttonVariants({ variant: "whatsapp", size: "sm" })}
        >
          <WhatsAppIcon className="size-[18px]" />
          WhatsApp
        </button>
        <button
          type="button"
          onClick={() => setEditing((open) => !open)}
          aria-expanded={editing}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          {editing ? "Close" : "Update"}
        </button>
      </div>

      {contactError && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {contactError}
        </p>
      )}

      {editing && (
        <form
          ref={formRef}
          action={formAction}
          onSubmit={keepValuesOnSubmit(formAction)}
          className="mt-4 grid gap-3 border-t border-gray-100 pt-4"
        >
          <input type="hidden" name="code" value={row.code} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                className="block text-sm font-medium text-gray-700"
                htmlFor={`${row.code}-status`}
              >
                Status
              </label>
              <select
                id={`${row.code}-status`}
                name="status"
                defaultValue={row.status}
                className={fieldClasses}
              >
                {LEAD_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {LEAD_STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                className="block text-sm font-medium text-gray-700"
                htmlFor={`${row.code}-follow-up`}
              >
                Next follow-up
              </label>
              <input
                id={`${row.code}-follow-up`}
                name="followUp"
                type="date"
                defaultValue={row.followUp}
                className={fieldClasses}
              />
            </div>
          </div>
          <div>
            <label
              className="block text-sm font-medium text-gray-700"
              htmlFor={`${row.code}-remark`}
            >
              Remark
            </label>
            <textarea
              id={`${row.code}-remark`}
              name="remark"
              rows={2}
              maxLength={2000}
              placeholder="What was said?"
              className={`${fieldClasses} py-2`}
            />
          </div>

          {state.status === "error" && (
            <p role="alert" className="text-sm text-red-700">
              {state.message}
            </p>
          )}
          {state.status === "saved" && (
            <p role="status" className="text-sm text-green-800">
              Saved.
            </p>
          )}

          <Button
            type="submit"
            size="sm"
            loading={saving}
            className="justify-self-start"
          >
            Save
          </Button>
        </form>
      )}

      {row.documents.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-primary-700">
            Documents ({row.documents.length})
          </summary>
          <div className="mt-2">
            <DocumentsPanel documents={row.documents} />
          </div>
        </details>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold text-primary-700">
          Applications ({row.applications.length})
        </summary>
        <div className="mt-2">
          <ApplicationsEditor
            leadCode={row.code}
            applications={row.applications}
          />
        </div>
      </details>
    </li>
  );
}
