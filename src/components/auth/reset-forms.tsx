"use client";

import { Mail, Send } from "lucide-react";
import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  type ForgotState,
  requestPasswordReset,
  type ResetState,
  resetPassword,
} from "@/lib/auth/reset-password-actions";

import {
  authInputClasses,
  authLabelClasses,
  FormAlert,
  InputIcon,
} from "./auth-fields";
import { PasswordChecks } from "./password-checks";
import { PasswordInput } from "./password-input";

/** Step 1: ask for a link. The answer is the same for any email. */
export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<ForgotState, FormData>(
    requestPasswordReset,
    { status: "idle" },
  );

  if (state.status === "sent") {
    return (
      <FormAlert tone="success" className="mt-7">
        If that email belongs to a partner account, we have sent a link to it.
        It works once, for one hour. Check your spam folder too.
      </FormAlert>
    );
  }

  return (
    <form action={formAction} className="mt-7 grid gap-5">
      <div>
        <label className={authLabelClasses} htmlFor="forgot-email">
          Email
        </label>
        <div className="relative mt-1.5">
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="you@example.com"
            required
            autoFocus
            className={authInputClasses}
          />
          <InputIcon>
            <Mail />
          </InputIcon>
        </div>
      </div>
      {state.status === "error" && <FormAlert>{state.message}</FormAlert>}
      <Button
        type="submit"
        size="lg"
        block
        loading={pending}
        className="rounded-lg shadow-glow"
      >
        <Send aria-hidden="true" className="size-[18px]" />
        Send me a link
      </Button>
    </form>
  );
}

/** Step 2: choose the new password from the emailed link. */
export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<ResetState, FormData>(
    resetPassword,
    { status: "idle" },
  );
  // Only for the checklist; the server checks everything again.
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  return (
    <form action={formAction} className="mt-7 grid gap-5">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className={authLabelClasses} htmlFor="reset-next">
          New password
        </label>
        <p id="reset-next-help" className="mt-0.5 text-xs text-gray-500">
          A short sentence works well.
        </p>
        <div className="mt-1.5">
          <PasswordInput
            id="reset-next"
            name="next"
            autoComplete="new-password"
            required
            aria-describedby="reset-next-help"
            autoFocus
            onChange={(event) => setNext(event.target.value)}
          />
        </div>
      </div>
      <div>
        <label className={authLabelClasses} htmlFor="reset-confirm">
          New password again
        </label>
        <div className="mt-1.5">
          <PasswordInput
            id="reset-confirm"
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
