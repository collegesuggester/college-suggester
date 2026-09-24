"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  applyLeadImport,
  discardLeadImport,
  type LeadImportState,
  previewLeadImport,
  updateLeadImport,
} from "@/lib/leads/import/import-actions";
import { LEAD_FIELD_LABELS, LEAD_FIELDS } from "@/lib/leads/import/columns";
import { MANUAL_SOURCES } from "@/lib/leads/manual-lead-schema";

type Partner = { userId: string; label: string };

const inputClasses =
  "min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800";

const CONSENT =
  "I confirm that these students (or their parents) agreed to be contacted by College Suggester and its counsellors about college admissions, and to College Suggester keeping these details.";

function Message({ state }: { state: LeadImportState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  if (state.status === "applied") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

/** Who the new leads go to: nobody, one partner, or several taking turns. */
function PartnerChoice({
  partners,
  selected = [],
}: {
  partners: Partner[];
  selected?: string[];
}) {
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-gray-700">
        Give the new leads to
      </legend>
      <p className="text-xs text-gray-500">
        Tick none to assign later. Tick one partner to give them all, or several
        to share the leads between them in turn. A number already in the CRM
        stays with its current partner.
      </p>
      {partners.length === 0 ? (
        <p className="mt-1 text-sm text-gray-600">No active partners yet.</p>
      ) : (
        <ul className="mt-1 grid gap-1">
          {partners.map((partner) => (
            <li key={partner.userId}>
              <label className="flex min-h-9 items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  name="partnerIds"
                  value={partner.userId}
                  defaultChecked={selected.includes(partner.userId)}
                  className="size-5"
                />
                {partner.label}
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

/** Step 1: choose the sheet. Checks the whole sheet; saves nothing yet. */
export function UploadForm({ partners }: { partners: Partner[] }) {
  const [state, formAction, pending] = useActionState<
    LeadImportState,
    FormData
  >(previewLeadImport, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-4">
      <div>
        <label
          htmlFor="lead-file"
          className="block text-sm font-medium text-gray-700"
        >
          Excel or CSV file
        </label>
        <p className="text-xs text-gray-500">
          .xlsx or .csv, up to 5 MB and 2,000 rows. The first row must be the
          column names.
        </p>
        <input
          id="lead-file"
          name="file"
          type="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="mt-1 block w-full text-sm text-gray-700 file:me-3 file:min-h-11 file:rounded-md file:border-0 file:bg-primary-50 file:px-4 file:font-semibold file:text-primary-700 hover:file:bg-primary-100"
        />
      </div>
      <div>
        <label
          htmlFor="lead-sheet-url"
          className="block text-sm font-medium text-gray-700"
        >
          Or a Google Sheets link
        </label>
        <p className="text-xs text-gray-500">
          Share the sheet as &ldquo;Anyone with the link can view&rdquo;.
        </p>
        <input
          id="lead-sheet-url"
          name="sheetUrl"
          type="url"
          placeholder="https://docs.google.com/spreadsheets/d/…"
          className={`${inputClasses} mt-1`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="lead-source"
            className="block text-sm font-medium text-gray-700"
          >
            Where did these leads come from?
          </label>
          <p className="text-xs text-gray-500">
            For rows with no Source of their own.
          </p>
          <select
            id="lead-source"
            name="defaultSource"
            defaultValue="instagram"
            className={`${inputClasses} mt-1`}
          >
            {MANUAL_SOURCES.map((source) => (
              <option key={source.value} value={source.value}>
                {source.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="lead-campaign"
            className="block text-sm font-medium text-gray-700"
          >
            Campaign
          </label>
          <p className="text-xs text-gray-500">
            Optional, for rows with no Campaign. Only admins see it.
          </p>
          <input
            id="lead-campaign"
            name="campaign"
            type="text"
            maxLength={100}
            className={`${inputClasses} mt-1`}
          />
        </div>
      </div>

      <PartnerChoice partners={partners} />

      <label className="flex items-start gap-3 text-sm text-gray-700">
        <input
          type="checkbox"
          name="consent"
          className="mt-0.5 size-5 shrink-0"
        />
        <span>{CONSENT}</span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          Check the sheet
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

/** Which column of the sheet is which field, and who gets the leads. */
export function MatchForm({
  id,
  headers,
  mapping,
  defaultSource,
  campaign,
  partners,
  selectedPartners,
}: {
  id: string;
  headers: string[];
  mapping: Record<string, number | null>;
  defaultSource: string;
  campaign: string;
  partners: Partner[];
  selectedPartners: string[];
}) {
  const [state, formAction, pending] = useActionState<
    LeadImportState,
    FormData
  >(updateLeadImport, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="id" value={id} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LEAD_FIELDS.map((field) => (
          <div key={field}>
            <label
              htmlFor={`map-${field}`}
              className="block text-sm font-medium text-gray-700"
            >
              {LEAD_FIELD_LABELS[field]}
              {(field === "name" || field === "phone") && " *"}
            </label>
            <select
              id={`map-${field}`}
              name={`map_${field}`}
              defaultValue={
                mapping[field] === null ? "" : String(mapping[field])
              }
              className={`${inputClasses} mt-1`}
            >
              <option value="">Not in this sheet</option>
              {headers.map((heading, index) => (
                <option key={index} value={index}>
                  {heading || `Column ${index + 1}`}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="edit-source"
            className="block text-sm font-medium text-gray-700"
          >
            Source for rows that have none
          </label>
          <select
            id="edit-source"
            name="defaultSource"
            defaultValue={defaultSource}
            className={`${inputClasses} mt-1`}
          >
            {MANUAL_SOURCES.map((source) => (
              <option key={source.value} value={source.value}>
                {source.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="edit-campaign"
            className="block text-sm font-medium text-gray-700"
          >
            Campaign for rows that have none
          </label>
          <input
            id="edit-campaign"
            name="campaign"
            type="text"
            maxLength={100}
            defaultValue={campaign}
            className={`${inputClasses} mt-1`}
          />
        </div>
      </div>

      <PartnerChoice partners={partners} selected={selectedPartners} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" loading={pending}>
          Update the check
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

/** Step 2: save exactly what the preview showed, or throw it away. */
export function ConfirmForms({
  id,
  canApply,
}: {
  id: string;
  canApply: boolean;
}) {
  const [applyState, applyAction, applying] = useActionState<
    LeadImportState,
    FormData
  >(applyLeadImport, { status: "idle" });
  const [, discardAction, discarding] = useActionState<
    LeadImportState,
    FormData
  >(discardLeadImport, { status: "idle" });

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {canApply && (
          <form action={applyAction}>
            <input type="hidden" name="id" value={id} />
            <Button type="submit" variant="cta" loading={applying}>
              Import the leads
            </Button>
          </form>
        )}
        <form action={discardAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="ghost" loading={discarding}>
            {canApply ? "Cancel" : "Discard this check"}
          </Button>
        </form>
      </div>
      <Message state={applyState} />
    </div>
  );
}
