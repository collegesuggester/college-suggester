"use client";

import { useTranslations } from "next-intl";
import { TurnstileWidget } from "@/components/security/turnstile-widget";
import { useActionState, useId } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { languageNames } from "@/i18n/languages";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { applyAsPartner, type ApplyState } from "@/lib/partners/apply-action";
import {
  PARTNER_AVAILABILITY,
  PARTNER_STREAMS,
  type PartnerErrorCode,
} from "@/lib/partners/application-schema";

/**
 * The "Join as Partner" application (PRT-02).
 *
 * One plain form, no steps: someone applying to work with the client is
 * willing to fill in a page, and splitting it up would only hide how much is
 * being asked. Validation runs again on the server.
 */

const fieldClasses =
  "mt-1 min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";
const labelClasses = "block text-sm font-medium text-gray-700";
const errorClasses = "mt-1 text-sm text-red-700";

export function PartnerApplicationForm({
  locale,
  consentText,
  states,
  turnstileSiteKey = null,
  nonce,
}: {
  locale: string;
  consentText: string;
  states: { value: string; label: string }[];
  turnstileSiteKey?: string | null;
  /** This page's CSP nonce, for the bot check's script. */
  nonce?: string;
}) {
  const t = useTranslations("JoinAsPartner");
  const formId = useId();
  const field = (name: string) => `${formId}-${name}`;

  const [state, formAction, pending] = useActionState<ApplyState, FormData>(
    applyAsPartner,
    { status: "idle" },
  );

  const errors = state.status === "invalid" ? state.errors : {};
  const errorFor = (name: keyof typeof errors) => {
    const code = errors[name] as PartnerErrorCode | undefined;
    return code ? t(`errors.${code}`) : null;
  };

  if (state.status === "received") {
    return (
      <div
        role="status"
        className="rounded-xl border border-green-600 bg-green-50 p-6"
      >
        <h2 className="font-heading text-lg font-bold text-ink">
          {t("receivedTitle")}
        </h2>
        <p className="mt-2 text-gray-700">{t("receivedBody")}</p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      // A rejected application must not empty the form.
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <h2 className="font-heading text-lg font-bold text-ink">
        {t("formTitle")}
      </h2>
      <input type="hidden" name="locale" value={locale} />

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold text-ink">
          {t("aboutYou")}
        </legend>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClasses} htmlFor={field("name")}>
              {t("name")}
            </label>
            <input
              id={field("name")}
              name="name"
              type="text"
              autoComplete="name"
              required
              className={fieldClasses}
              aria-invalid={errorFor("name") ? true : undefined}
            />
            {errorFor("name") && (
              <p className={errorClasses}>{errorFor("name")}</p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("phone")}>
              {t("phone")}
            </label>
            <input
              id={field("phone")}
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              required
              placeholder={t("phonePlaceholder")}
              className={fieldClasses}
              aria-invalid={errorFor("phone") ? true : undefined}
            />
            {errorFor("phone") && (
              <p className={errorClasses}>{errorFor("phone")}</p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("email")}>
              {t("email")}
            </label>
            <input
              id={field("email")}
              name="email"
              type="email"
              autoComplete="email"
              required
              className={fieldClasses}
              aria-invalid={errorFor("email") ? true : undefined}
              aria-describedby={field("email-help")}
            />
            <p id={field("email-help")} className="mt-1 text-xs text-gray-500">
              {t("emailHelp")}
            </p>
            {errorFor("email") && (
              <p className={errorClasses}>{errorFor("email")}</p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("city")}>
              {t("city")}
            </label>
            <input
              id={field("city")}
              name="city"
              type="text"
              autoComplete="address-level2"
              required
              className={fieldClasses}
              aria-invalid={errorFor("city") ? true : undefined}
            />
            {errorFor("city") && (
              <p className={errorClasses}>{errorFor("city")}</p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("state")}>
              {t("state")}
            </label>
            <select
              id={field("state")}
              name="stateSlug"
              className={fieldClasses}
            >
              <option value="">{t("chooseState")}</option>
              {states.map((state) => (
                <option key={state.value} value={state.value}>
                  {state.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-ink">
          {t("yourWork")}
        </legend>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClasses} htmlFor={field("qualification")}>
              {t("qualification")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("qualification")}
              name="qualification"
              type="text"
              className={fieldClasses}
            />
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("experience")}>
              {t("experienceYears")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("experience")}
              name="experienceYears"
              type="text"
              inputMode="numeric"
              className={fieldClasses}
              aria-invalid={errorFor("experienceYears") ? true : undefined}
            />
            {errorFor("experienceYears") && (
              <p className={errorClasses}>{errorFor("experienceYears")}</p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("organisation")}>
              {t("organisation")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("organisation")}
              name="organisation"
              type="text"
              className={fieldClasses}
            />
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("students")}>
              {t("studentsPerYear")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("students")}
              name="studentsPerYear"
              type="text"
              inputMode="numeric"
              className={fieldClasses}
              aria-invalid={errorFor("studentsPerYear") ? true : undefined}
            />
            {errorFor("studentsPerYear") && (
              <p className={errorClasses}>{errorFor("studentsPerYear")}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <span className={labelClasses}>{t("streams")}</span>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {PARTNER_STREAMS.map((stream) => (
                <label
                  key={stream}
                  className="flex min-h-11 items-center gap-2 text-sm text-gray-700"
                >
                  <input
                    type="checkbox"
                    name="streams"
                    value={stream}
                    className="size-4"
                  />
                  {t(`streamOptions.${stream}`)}
                </label>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <span className={labelClasses}>{t("languages")}</span>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {routing.locales.map((code) => (
                <label
                  key={code}
                  className="flex min-h-11 items-center gap-2 text-sm text-gray-700"
                >
                  <input
                    type="checkbox"
                    name="languages"
                    value={code}
                    className="size-4"
                  />
                  <span lang={code}>{languageNames[code]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className={labelClasses} htmlFor={field("universities")}>
              {t("universitiesWorkedWith")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <textarea
              id={field("universities")}
              name="universitiesWorkedWith"
              rows={2}
              maxLength={500}
              className={cn(fieldClasses, "py-2")}
            />
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("linkedin")}>
              {t("linkedinUrl")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("linkedin")}
              name="linkedinUrl"
              type="url"
              className={fieldClasses}
              aria-invalid={errorFor("linkedinUrl") ? true : undefined}
            />
            {errorFor("linkedinUrl") && (
              <p className={errorClasses}>{errorFor("linkedinUrl")}</p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("availability")}>
              {t("availability")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <select
              id={field("availability")}
              name="availability"
              className={fieldClasses}
            >
              <option value="">{t("optional")}</option>
              {PARTNER_AVAILABILITY.map((value) => (
                <option key={value} value={value}>
                  {t(`availabilityOptions.${value}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      {/* The exact wording is stored with the application, as for a lead. */}
      <label className="mt-6 flex gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          name="consent"
          required
          className="mt-1 size-4 shrink-0"
          aria-invalid={errorFor("consent") ? true : undefined}
        />
        <span>{consentText}</span>
      </label>
      {errorFor("consent") && (
        <p className={errorClasses}>{errorFor("consent")}</p>
      )}

      {turnstileSiteKey && (
        <TurnstileWidget
          siteKey={turnstileSiteKey}
          nonce={nonce}
          resetKey={state}
          className="mt-4"
        />
      )}

      {state.status === "error" && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700"
        >
          {t(state.reason)}
        </p>
      )}
      {state.status === "invalid" && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {t("fixErrors")}
        </p>
      )}

      <Button
        type="submit"
        variant="cta"
        size="lg"
        loading={pending}
        className="mt-5"
      >
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
