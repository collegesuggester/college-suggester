"use client";

import {
  createContext,
  type ReactNode,
  useActionState,
  useContext,
  useId,
  useRef,
  useState,
} from "react";

import { useResetAfterSuccess } from "@/components/forms/keep-values-on-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type ApplicationState,
  removeApplication,
  saveApplication,
} from "@/lib/applications/application-actions";
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from "@/lib/applications/rules";

type UniversityOption = { id: string; name: string };

/**
 * The universities to choose from, given once for a whole page: the
 * partner's sheet has an editor per student, and the list is the same.
 */
const UniversitiesContext = createContext<UniversityOption[]>([]);

export function ApplicationUniversities({
  universities,
  children,
}: {
  universities: UniversityOption[];
  children: ReactNode;
}) {
  return (
    <UniversitiesContext.Provider value={universities}>
      {children}
    </UniversitiesContext.Provider>
  );
}

export type EditorApplication = {
  id: string;
  universityName: string;
  courseText: string | null;
  status: ApplicationStatus;
  note: string | null;
};

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";
const labelClasses = "block text-sm font-medium text-gray-700";

const ERRORS: Record<string, string> = {
  university: "Choose a university.",
  status: "Choose a status.",
  tooLong: "That is too long: course up to 100 letters, note up to 500.",
  notAllowed: "You can't change this student's applications.",
  notFound: "That application no longer exists. Reload the page.",
};

const TONES: Record<
  ApplicationStatus,
  "gray" | "blue" | "amber" | "green" | "violet"
> = {
  shortlisted: "gray",
  applied: "blue",
  offer_received: "amber",
  admitted: "green",
  rejected: "gray",
  withdrawn: "violet",
};

function Problem({ state }: { state: ApplicationState }) {
  return state.status === "error" ? (
    <p role="alert" className="text-sm text-red-700">
      {ERRORS[state.reason]}
    </p>
  ) : null;
}

function StatusSelect({
  id,
  value,
}: {
  id: string;
  value?: ApplicationStatus;
}) {
  return (
    <select id={id} name="status" defaultValue={value} className={fieldClasses}>
      {APPLICATION_STATUSES.map((status) => (
        <option key={status} value={status}>
          {APPLICATION_STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  );
}

function ApplicationItem({
  leadCode,
  application,
}: {
  leadCode: string;
  application: EditorApplication;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [saved, save, saving] = useActionState(saveApplication, {
    status: "idle",
  } as ApplicationState);
  const [removed, remove, removing] = useActionState(removeApplication, {
    status: "idle",
  } as ApplicationState);
  const what = application.courseText
    ? `${application.universityName}, ${application.courseText}`
    : application.universityName;

  return (
    <li className="rounded-md border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-ink">{what}</span>
        <Badge tone={TONES[application.status]}>
          {APPLICATION_STATUS_LABELS[application.status]}
        </Badge>
        <button
          type="button"
          onClick={() => setEditing((open) => !open)}
          className="ms-auto min-h-9 rounded-md px-2 text-sm font-medium text-primary-700 hover:bg-primary-50"
          aria-expanded={editing}
        >
          {editing ? "Close" : "Change"}
        </button>
      </div>
      {application.note && !editing && (
        <p className="mt-1 text-sm text-gray-600">
          Note for the student: {application.note}
        </p>
      )}

      {editing && (
        <div className="mt-3 grid gap-3">
          <form action={save} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="leadCode" value={leadCode} />
            <input type="hidden" name="id" value={application.id} />
            <div>
              <label className={labelClasses} htmlFor={`${id}-status`}>
                Application status
              </label>
              <StatusSelect id={`${id}-status`} value={application.status} />
            </div>
            <div>
              <label className={labelClasses} htmlFor={`${id}-course`}>
                Course
              </label>
              <input
                id={`${id}-course`}
                name="courseText"
                defaultValue={application.courseText ?? ""}
                maxLength={100}
                className={fieldClasses}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClasses} htmlFor={`${id}-note`}>
                Note for the student
              </label>
              <input
                id={`${id}-note`}
                name="note"
                defaultValue={application.note ?? ""}
                maxLength={500}
                className={fieldClasses}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <Button type="submit" size="sm" loading={saving}>
                Save
              </Button>
              {saved.status === "saved" && (
                <span className="text-sm text-green-700">Saved.</span>
              )}
              <Problem state={saved} />
            </div>
          </form>
          <form action={remove} className="flex items-center gap-3">
            <input type="hidden" name="leadCode" value={leadCode} />
            <input type="hidden" name="id" value={application.id} />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              loading={removing}
            >
              Remove (recorded by mistake)
            </Button>
            <Problem state={removed} />
          </form>
        </div>
      )}
    </li>
  );
}

/**
 * A student's admission applications on the lead (DASH-02): change their
 * status as they move, add new ones. The student sees the same list, with
 * the notes, in "My applications".
 */
export function ApplicationsEditor({
  leadCode,
  applications,
}: {
  leadCode: string;
  applications: EditorApplication[];
}) {
  const universities = useContext(UniversitiesContext);
  const id = useId();
  const [added, add, adding] = useActionState(saveApplication, {
    status: "idle",
  } as ApplicationState);
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, added, (state) => state.status === "saved");

  return (
    <div className="grid gap-3">
      {applications.length === 0 ? (
        <p className="text-sm text-gray-600">No applications recorded yet.</p>
      ) : (
        <ul aria-label="Applications" className="grid gap-2">
          {applications.map((application) => (
            <ApplicationItem
              key={application.id}
              leadCode={leadCode}
              application={application}
            />
          ))}
        </ul>
      )}

      <details className="rounded-md border border-dashed border-gray-300 p-3">
        <summary className="cursor-pointer text-sm font-semibold text-primary-700">
          + Add an application
        </summary>
        <form
          ref={formRef}
          action={add}
          className="mt-3 grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="leadCode" value={leadCode} />
          <div className="sm:col-span-2">
            <label className={labelClasses} htmlFor={`${id}-university`}>
              University
            </label>
            <select
              id={`${id}-university`}
              name="universityId"
              required
              defaultValue=""
              className={fieldClasses}
            >
              <option value="" disabled>
                Choose a university
              </option>
              {universities.map((university) => (
                <option key={university.id} value={university.id}>
                  {university.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClasses} htmlFor={`${id}-new-course`}>
              Course (optional)
            </label>
            <input
              id={`${id}-new-course`}
              name="courseText"
              maxLength={100}
              placeholder="e.g. B.Tech CSE"
              className={fieldClasses}
            />
          </div>
          <div>
            <label className={labelClasses} htmlFor={`${id}-new-status`}>
              Application status
            </label>
            <StatusSelect id={`${id}-new-status`} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClasses} htmlFor={`${id}-new-note`}>
              Note for the student (optional)
            </label>
            <input
              id={`${id}-new-note`}
              name="note"
              maxLength={500}
              placeholder="e.g. Form fee paid; interview on 12 Oct"
              className={fieldClasses}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" size="sm" loading={adding}>
              Add application
            </Button>
            {added.status === "saved" && (
              <span className="text-sm text-green-700">Added.</span>
            )}
            <Problem state={added} />
          </div>
        </form>
      </details>
    </div>
  );
}
