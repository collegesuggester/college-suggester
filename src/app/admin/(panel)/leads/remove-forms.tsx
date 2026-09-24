"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  archiveLeads,
  deleteSpamLeads,
  eraseLead,
  type RemovalState,
  restoreLeads,
} from "@/lib/leads/lead-removal-actions";

function Message({ state }: { state: RemovalState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  if (state.status === "done") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

const inputClasses =
  "min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800";

/**
 * The four ways to take a lead out of view, on its own page: archive and
 * restore (reversible), erase the student's details, delete as spam (both for
 * good). The hard ones open a confirmation first, and the server asks for the
 * confirmation again.
 */
export function RemoveLeadPanel({
  code,
  archived,
  anonymised,
  canDeleteAsSpam,
  spamBlocker,
}: {
  code: string;
  archived: boolean;
  anonymised: boolean;
  canDeleteAsSpam: boolean;
  spamBlocker: string | null;
}) {
  const [archiveState, archiveAction, archiving] = useActionState<
    RemovalState,
    FormData
  >(archiveLeads, { status: "idle" });
  const [restoreState, restoreAction, restoring] = useActionState<
    RemovalState,
    FormData
  >(restoreLeads, { status: "idle" });
  const [eraseState, eraseAction, erasing] = useActionState<
    RemovalState,
    FormData
  >(eraseLead, { status: "idle" });
  const [spamState, spamAction, deleting] = useActionState<
    RemovalState,
    FormData
  >(deleteSpamLeads, { status: "idle" });
  const [open, setOpen] = useState<"erase" | "spam" | null>(null);

  return (
    <div className="grid gap-5">
      {!archived && (
        <form action={archiveAction} className="grid gap-2">
          <input type="hidden" name="codes" value={code} />
          <label
            htmlFor="archive-reason"
            className="block text-sm font-medium text-gray-700"
          >
            Archive: hide from the inbox and the partner. Nothing is lost.
          </label>
          <input
            id="archive-reason"
            name="reason"
            type="text"
            maxLength={500}
            placeholder="Reason (optional)"
            className={inputClasses}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="outline" loading={archiving}>
              Archive this lead
            </Button>
          </div>
        </form>
      )}

      {archived && !anonymised && (
        <form action={restoreAction} className="grid gap-2">
          <input type="hidden" name="codes" value={code} />
          <p className="text-sm text-gray-700">
            This lead is archived: hidden from the inbox and the partner.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="outline" loading={restoring}>
              Restore to the inbox
            </Button>
          </div>
        </form>
      )}

      {!anonymised && (
        <div className="border-t border-gray-100 pt-4">
          {open === "erase" ? (
            <form action={eraseAction} className="grid gap-2">
              <input type="hidden" name="code" value={code} />
              <p className="text-sm text-gray-700">
                The student asked for their details to be deleted. Their name,
                number, email and every note about them are removed for good.
                The statistics stay.
              </p>
              <input
                name="reason"
                type="text"
                maxLength={500}
                placeholder="Note, e.g. request received by email"
                aria-label="Note about the erase request"
                className={inputClasses}
              />
              <label className="flex items-start gap-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  name="confirm"
                  value="yes"
                  className="mt-0.5 size-5 shrink-0"
                />
                <span>I understand this can&rsquo;t be undone.</span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="danger" loading={erasing}>
                  Erase the student&rsquo;s details
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setOpen(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen("erase")}
              >
                Erase the student&rsquo;s details…
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="border-t border-gray-100 pt-4">
        {!canDeleteAsSpam ? (
          <p className="text-sm text-gray-600">{spamBlocker}</p>
        ) : open === "spam" ? (
          <form action={spamAction} className="grid gap-2">
            <input type="hidden" name="codes" value={code} />
            <p className="text-sm text-gray-700">
              For junk that never reached a partner. The lead and its history
              are deleted for good.
            </p>
            <label className="flex items-start gap-3 text-sm text-gray-700">
              <input
                type="checkbox"
                name="confirm"
                value="yes"
                className="mt-0.5 size-5 shrink-0"
              />
              <span>I understand this can&rsquo;t be undone.</span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="danger" loading={deleting}>
                Delete this lead
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen("spam")}
          >
            Delete as spam…
          </Button>
        )}
      </div>

      <Message state={archiveState} />
      <Message state={restoreState} />
      <Message state={eraseState} />
      <Message state={spamState} />
    </div>
  );
}

/** Reads the ticked inbox rows when the form is sent (they belong to the assign form). */
function withTickedRows(action: (formData: FormData) => void) {
  return (formData: FormData) => {
    document
      .querySelectorAll<HTMLInputElement>('input[name="codes"]:checked')
      .forEach((box) => formData.append("codes", box.value));
    action(formData);
  };
}

/** Archive, restore or delete-as-spam for the rows ticked in the inbox. */
export function BulkRemoveForm({ archivedView }: { archivedView: boolean }) {
  const [archiveState, archiveAction, archiving] = useActionState<
    RemovalState,
    FormData
  >(archiveLeads, { status: "idle" });
  const [restoreState, restoreAction, restoring] = useActionState<
    RemovalState,
    FormData
  >(restoreLeads, { status: "idle" });
  const [spamState, spamAction, deleting] = useActionState<
    RemovalState,
    FormData
  >(deleteSpamLeads, { status: "idle" });
  const [asking, setAsking] = useState(false);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-gray-700">
          With the selected:
        </span>
        {archivedView ? (
          <form action={withTickedRows(restoreAction)}>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={restoring}
            >
              Restore
            </Button>
          </form>
        ) : (
          <form action={withTickedRows(archiveAction)}>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={archiving}
            >
              Archive
            </Button>
          </form>
        )}
        {!asking && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAsking(true)}
          >
            Delete as spam…
          </Button>
        )}
      </div>

      {asking && (
        <form
          action={withTickedRows(spamAction)}
          className="flex flex-wrap items-center gap-3 rounded-md bg-red-50 p-3"
        >
          <label className="flex items-center gap-2 text-sm text-red-800">
            <input
              type="checkbox"
              name="confirm"
              value="yes"
              className="size-5"
            />
            Delete the selected leads for good. Leads a partner has held are
            skipped.
          </label>
          <Button type="submit" variant="danger" size="sm" loading={deleting}>
            Delete
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAsking(false)}
          >
            Cancel
          </Button>
        </form>
      )}

      <Message state={archiveState} />
      <Message state={restoreState} />
      <Message state={spamState} />
    </div>
  );
}
