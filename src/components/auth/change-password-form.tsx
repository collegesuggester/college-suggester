"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  changePassword,
  type ChangePasswordState,
} from "@/lib/auth/change-password-action";

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<
    ChangePasswordState,
    FormData
  >(changePassword, { status: "idle" });

  return (
    <form action={formAction} className="mt-6 grid gap-4">
      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="current"
        >
          Current password
        </label>
        <input
          id="current"
          name="current"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClasses}
        />
      </div>

      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="next"
        >
          New password
        </label>
        <input
          id="next"
          name="next"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          aria-describedby="next-help"
          className={fieldClasses}
        />
        <p id="next-help" className="mt-1 text-xs text-gray-500">
          At least 12 characters. A short sentence you&rsquo;ll remember is
          stronger than a clever word.
        </p>
      </div>

      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="confirm"
        >
          New password again
        </label>
        <input
          id="confirm"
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
