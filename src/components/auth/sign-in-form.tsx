"use client";

import type { Route } from "next";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { signIn, type SignInState } from "@/lib/auth/sign-in-action";

const MESSAGES: Record<string, string> = {
  invalid: "That email and password don't match an account.",
  suspended:
    "This account has been suspended. Please contact the office to reopen it.",
  rateLimited: "Too many attempts. Please wait a few minutes and try again.",
};

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";

export function SignInForm({ forgotHref }: { forgotHref?: string }) {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(
    signIn,
    { status: "idle" },
  );
  const passwordRef = useRef<HTMLInputElement>(null);

  // The usual sign-in manners: a refused attempt keeps the email and clears
  // only the password, ready to be typed again.
  useEffect(() => {
    if (state.status === "error" && passwordRef.current) {
      passwordRef.current.value = "";
      passwordRef.current.focus();
    }
  }, [state]);

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      className="mt-6 grid gap-4"
    >
      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="email"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          className={fieldClasses}
        />
      </div>

      <div>
        <label
          className="block text-sm font-medium text-gray-700"
          htmlFor="password"
        >
          Password
        </label>
        <input
          ref={passwordRef}
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClasses}
        />
      </div>

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {MESSAGES[state.reason]}
        </p>
      )}

      <Button type="submit" size="lg" block loading={pending}>
        Sign in
      </Button>

      {forgotHref && (
        <p className="text-center text-sm">
          <Link
            href={forgotHref as Route}
            className="font-medium text-primary-700"
          >
            Forgot your password?
          </Link>
        </p>
      )}
    </form>
  );
}
