"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  changePassword,
  type ChangePasswordState,
} from "@/lib/auth/change-password-action";

import { authLabelClasses, FormAlert } from "./auth-fields";
import { MIN_PASSWORD_LENGTH, PasswordChecks } from "./password-checks";
import { PasswordInput } from "./password-input";

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<
    ChangePasswordState,
    FormData
  >(changePassword, { status: "idle" });
  // Only for the checklist; the server checks everything again.
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  return (
    <form action={formAction} className="mt-7 grid gap-5">
      <div>
        <label className={authLabelClasses} htmlFor="current">
          Current password
        </label>
        <div className="mt-1.5">
          <PasswordInput
            id="current"
            name="current"
            autoComplete="current-password"
            required
            autoFocus
          />
        </div>
      </div>

      <div>
        <label className={authLabelClasses} htmlFor="next">
          New password
        </label>
        <p id="next-help" className="mt-0.5 text-xs text-gray-500">
          A short sentence you&rsquo;ll remember is stronger than a clever word.
        </p>
        <div className="mt-1.5">
          <PasswordInput
            id="next"
            name="next"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            aria-describedby="next-help"
            onChange={(event) => setNext(event.target.value)}
          />
        </div>
      </div>

      <div>
        <label className={authLabelClasses} htmlFor="confirm">
          New password again
        </label>
        <div className="mt-1.5">
          <PasswordInput
            id="confirm"
            name="confirm"
            autoComplete="new-password"
            required
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>
      </div>

      <PasswordChecks password={next} confirm={confirm} />

      {state.status === "error" && <FormAlert>{state.message}</FormAlert>}

      <Button
        type="submit"
        size="lg"
        block
        loading={pending}
        className="rounded-lg shadow-glow"
      >
        Save new password
      </Button>
    </form>
  );
}
