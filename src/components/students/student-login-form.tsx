"use client";

import { ArrowLeft, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";

import { TurnstileWidget } from "@/components/security/turnstile-widget";
import { Button } from "@/components/ui/button";
import {
  type OtpRequestState,
  type OtpVerifyState,
  requestStudentOtp,
  verifyStudentOtp,
} from "@/lib/students/otp-actions";

const inputClasses =
  "mt-1 block min-h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-base focus:border-primary-500";

/**
 * Student sign-in (DASH-01): the mobile number, then the 6-digit code sent to
 * it. Both steps are real forms posting to Server Actions, so they work before
 * JavaScript has loaded; "Change number" simply goes back to step one.
 */
export function StudentLoginForm({
  locale,
  turnstileSiteKey,
  nonce,
  next,
}: {
  locale: string;
  turnstileSiteKey: string | null;
  nonce?: string;
  /** Where to go after signing in (already checked by the page). */
  next?: string | null;
}) {
  const t = useTranslations("Student");
  const id = useId();
  const [sent, sendAction, sending] = useActionState<OtpRequestState, FormData>(
    requestStudentOtp,
    { status: "idle" },
  );
  const [checked, verifyAction, verifying] = useActionState<
    OtpVerifyState,
    FormData
  >(verifyStudentOtp, { status: "idle" });
  // "Change number" returns to step one without losing what was typed.
  const [editing, setEditing] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");

  const onCodeStep = sent.status === "sent" && !editing;

  if (onCodeStep) {
    return (
      <div>
        <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">
          {t("codeSentTo", { phone: sent.masked })}
        </p>
        <form action={verifyAction} className="mt-5">
          <input type="hidden" name="phone" value={sent.phone} />
          <input type="hidden" name="locale" value={locale} />
          {next && <input type="hidden" name="next" value={next} />}
          <label
            htmlFor={`${id}-code`}
            className="block text-sm font-medium text-gray-700"
          >
            {t("codeLabel")}
          </label>
          <input
            id={`${id}-code`}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            className={`${inputClasses} text-center text-2xl font-semibold tracking-[0.5em]`}
          />
          {checked.status === "error" && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {checked.reason === "wrongCode"
                ? t("error_wrongCode", { attempts: checked.attemptsLeft ?? 0 })
                : t(`error_${checked.reason}`)}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            block
            loading={verifying}
            className="mt-5"
          >
            {t("verify")}
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary-700 hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t("changeNumber")}
          </button>
          <form action={sendAction}>
            <input type="hidden" name="phone" value={sent.phone} />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex min-h-11 items-center font-medium text-primary-700 hover:underline disabled:text-gray-400"
            >
              {t("resend")}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <form
      action={(formData) => {
        setEditing(false);
        sendAction(formData);
      }}
    >
      <label
        htmlFor={`${id}-phone`}
        className="block text-sm font-medium text-gray-700"
      >
        {t("phoneLabel")}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-0 mt-1 flex items-center gap-1.5 ps-3 font-medium text-gray-600">
          <Smartphone aria-hidden="true" className="size-4" />
          +91
        </span>
        <input
          id={`${id}-phone`}
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder={t("phonePlaceholder")}
          required
          value={phoneInput}
          onChange={(event) => setPhoneInput(event.target.value)}
          className={`${inputClasses} ps-20`}
        />
      </div>

      {turnstileSiteKey && (
        <TurnstileWidget
          siteKey={turnstileSiteKey}
          nonce={nonce}
          resetKey={sent}
          className="mt-4"
        />
      )}

      {sent.status === "error" && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {t(`error_${sent.reason}`, { seconds: sent.wait ?? 0 })}
        </p>
      )}

      <Button type="submit" size="lg" block loading={sending} className="mt-5">
        {t("sendCode")}
      </Button>
      <p className="mt-4 text-xs text-gray-500">{t("privacyNote")}</p>
    </form>
  );
}
