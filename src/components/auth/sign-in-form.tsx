"use client";

import { ArrowRight, Mail } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { signIn, type SignInState } from "@/lib/auth/sign-in-action";

import {
  authInputClasses,
  authLabelClasses,
  FormAlert,
  InputIcon,
} from "./auth-fields";
import { PasswordInput } from "./password-input";

const MESSAGES: Record<string, string> = {
  invalid: "That email and password don't match an account.",
  suspended:
    "This account has been suspended. Please contact the office to reopen it.",
  rateLimited: "Too many attempts. Please wait a few minutes and try again.",
};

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
      className="mt-7 grid gap-5"
    >
      <div>
        <label className={authLabelClasses} htmlFor="email">
          Email
        </label>
        <div className="relative mt-1.5">
          <input
            id="email"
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

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label className={authLabelClasses} htmlFor="password">
            Password
          </label>
          {forgotHref && (
            <Link
              href={forgotHref as Route}
              className="-my-2 py-2 text-sm font-medium text-primary-700 hover:text-primary-800 hover:underline"
            >
              Forgot your password?
            </Link>
          )}
        </div>
        <div className="mt-1.5">
          <PasswordInput
            ref={passwordRef}
            id="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </div>
      </div>

      {state.status === "error" && (
        <FormAlert>{MESSAGES[state.reason]}</FormAlert>
      )}

      <Button
        type="submit"
        size="lg"
        block
        loading={pending}
        className="rounded-lg shadow-glow"
      >
        Sign in
        <ArrowRight aria-hidden="true" className="size-5" />
      </Button>
    </form>
  );
}
