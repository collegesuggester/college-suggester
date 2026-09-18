"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  archiveUniversityCourse,
  type CourseStatusState,
  restoreUniversityCourse,
  setUniversityCourseVisibility,
} from "@/lib/catalogue/university-course-actions";

import { Outcome } from "../../status-forms";

type Props = { universityId: string; id: string };

function Ids({ universityId, id }: Props) {
  return (
    <>
      <input type="hidden" name="universityId" value={universityId} />
      <input type="hidden" name="id" value={id} />
    </>
  );
}

/** Live or Hidden, for one course and its fees. */
export function CourseVisibilityForm({
  live,
  blockers,
  ...ids
}: Props & { live: boolean; blockers: string[] }) {
  const [state, formAction, pending] = useActionState<
    CourseStatusState,
    FormData
  >(setUniversityCourseVisibility, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3">
      <Ids {...ids} />
      <input type="hidden" name="visibility" value={live ? "hidden" : "live"} />

      {!live && blockers.length > 0 && state.status === "idle" && (
        <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          <p className="font-medium">Before it can go live:</p>
          <ul className="mt-1 list-disc ps-5">
            {blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </div>
      )}

      <Outcome state={state} />

      <Button
        type="submit"
        variant={live ? "outline" : "cta"}
        loading={pending}
        className="justify-self-start"
      >
        {live ? "Hide from website" : "Make live"}
      </Button>
    </form>
  );
}

export function CourseArchiveForm(ids: Props) {
  const [state, formAction, pending] = useActionState<
    CourseStatusState,
    FormData
  >(archiveUniversityCourse, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3">
      <Ids {...ids} />
      <Outcome state={state} />
      <Button
        type="submit"
        variant="danger"
        loading={pending}
        className="justify-self-start"
      >
        Archive course
      </Button>
    </form>
  );
}

export function CourseRestoreForm(ids: Props) {
  const [state, formAction, pending] = useActionState<
    CourseStatusState,
    FormData
  >(restoreUniversityCourse, { status: "idle" });

  return (
    <form action={formAction} className="grid gap-3">
      <Ids {...ids} />
      <Outcome state={state} />
      <Button type="submit" loading={pending} className="justify-self-start">
        Restore course
      </Button>
    </form>
  );
}
