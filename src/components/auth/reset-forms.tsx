"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  type ForgotState,
  requestPasswordReset,
  type ResetState,
  resetPassword,
} from "@/lib/auth/reset-password-actions";

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

/** Step 1: ask for a link. The answer is the same for any email. */
export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<ForgotState, FormData>(
    requestPasswordReset,
    { status: "idle" },
  );

  if (state.status === "sent") {
    return (
      <p
        role="status"
        className="text-green-900 mt-6 rounded-md bg-green-50 p-4 text-sm"
      >
        If that email belongs to a partner account, we have sent a link to it.
        It works once, for one hour. Check your spam folder too.
      </p>
    );
  }

  return (
    <form action={formAction} className="mt-6 grid gap-4">
      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="forgot-email"
        >
          Email
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          className={fieldClasses}
        />
      </div>
      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" block loading={pending}>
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

  return (
    <form action={formAction} className="mt-6 grid gap-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="reset-next"
        >
          New password
        </label>
        <p className="text-xs text-gray-500">
          At least 12 characters. A short sentence works well.
        </p>
        <input
          id="reset-next"
          name="next"
          type="password"
          autoComplete="new-password"
          required
          className={fieldClasses}
        />
      </div>
      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="reset-confirm"
        >
          New password again
        </label>
        <input
          id="reset-confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          className={fieldClasses}
        />
      </div>
      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {state.message}
        </p>
      )}
      <Button type="submit" size="lg" block loading={pending}>
        Save new password
      </Button>
    </form>
  );
}
