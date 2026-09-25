"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  createStaff,
  setStaffStatus,
  type StaffState,
} from "@/lib/auth/staff-actions";
import {
  CREATABLE_STAFF_ROLES,
  STAFF_ROLE_HELP,
  STAFF_ROLE_LABELS,
} from "@/lib/auth/staff-schema";

import { Field, inputClasses } from "../form-parts";

export function CreateStaffForm() {
  const [state, formAction, pending] = useActionState<StaffState, FormData>(
    createStaff,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [copied, setCopied] = useState(false);
  useResetAfterSuccess(formRef, state, (result) => result.status === "created");
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <div className="grid gap-4">
      <form
        ref={formRef}
        action={formAction}
        onSubmit={keepValuesOnSubmit(formAction)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field
          name="name"
          idPrefix="staff"
          label="Name"
          error={errors.name}
          defaultValue=""
          input={(props) => (
            <input type="text" className={inputClasses} {...props} />
          )}
        />
        <Field
          name="email"
          idPrefix="staff"
          label="Email"
          error={errors.email}
          defaultValue=""
          input={(props) => (
            <input type="email" className={inputClasses} {...props} />
          )}
        />
        <Field
          name="role"
          idPrefix="staff"
          label="Role"
          error={errors.role}
          defaultValue="content_editor"
          wide
          input={(props) => (
            <select className={inputClasses} {...props}>
              {CREATABLE_STAFF_ROLES.map((role) => (
                <option key={role} value={role}>
                  {STAFF_ROLE_LABELS[role]}: {STAFF_ROLE_HELP[role]}
                </option>
              ))}
            </select>
          )}
        />
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button
            type="submit"
            loading={pending}
            onClick={() => setCopied(false)}
          >
            Create account
          </Button>
          {state.status === "error" && (
            <p role="alert" className="text-sm text-red-700">
              {state.message}
            </p>
          )}
        </div>
      </form>

      {state.status === "created" && (
        <div
          role="status"
          className="rounded-lg border border-green-600 bg-green-50 p-4"
        >
          <p className="font-semibold text-ink">
            Account created for {state.email}.
          </p>
          <p className="mt-1 text-sm text-gray-700">
            Give them this temporary password. It is shown once and can&rsquo;t
            be looked up again; they choose their own at first sign-in.
          </p>
          <dl className="mt-2 flex flex-wrap items-center gap-3">
            <dt className="sr-only">Temporary password</dt>
            <dd className="rounded bg-white px-3 py-2 font-mono text-sm select-all">
              {state.temporaryPassword}
            </dd>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard
                  .writeText(state.temporaryPassword)
                  .then(() => setCopied(true));
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </dl>
        </div>
      )}
    </div>
  );
}

export function StatusButton({
  id,
  name,
  suspended,
}: {
  id: string;
  name: string;
  suspended: boolean;
}) {
  const [state, formAction, pending] = useActionState<StaffState, FormData>(
    setStaffStatus,
    { status: "idle" },
  );
  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <input
        type="hidden"
        name="suspend"
        value={suspended ? "false" : "true"}
      />
      <Button
        type="submit"
        variant={suspended ? "outline" : "danger"}
        size="sm"
        loading={pending}
        aria-label={`${suspended ? "Reactivate" : "Suspend"} ${name}`}
      >
        {suspended ? "Reactivate" : "Suspend"}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      )}
      {state.status === "saved" && (
        <p role="status" className="text-sm text-green-800">
          {state.message}
        </p>
      )}
    </form>
  );
}
