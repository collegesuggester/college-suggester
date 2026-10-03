"use client";

import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { formatRupees } from "@/lib/catalogue/format";
import {
  CLASS_QUALIFICATIONS,
  type LeadErrorCode,
} from "@/lib/leads/lead-schema";
import {
  type CheckoutState,
  startCheckout,
} from "@/lib/payments/checkout-actions";

const fieldClasses =
  "mt-1 block min-h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-base focus:border-primary-500";
const labelClasses = "block text-sm font-medium text-gray-700";
const errorClasses = "mt-1 text-sm text-red-700";

/**
 * "Your details" (PAY-01): who the plan is for, before paying. The number is
 * the one they just verified, so it is shown, not asked for. It is recorded
 * as an enquiry about this plan, with the consent wording shown here.
 */
export function CheckoutForm({
  locale,
  planSlug,
  priceRupees,
  phone,
  consentText,
  values,
  partnerRef,
}: {
  locale: string;
  planSlug: string;
  priceRupees: number;
  /** The verified number, ready to show: "+91 98765 43210". */
  phone: string;
  consentText: string;
  /** A partner's code from their payment link, passed on unread. */
  partnerRef?: string | null;
  values: {
    name: string;
    email: string;
    classQualification: string;
    courseText: string;
    cityText: string;
  };
}) {
  const t = useTranslations("Checkout");
  const tLead = useTranslations("LeadForm");
  const id = useId();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(
    startCheckout,
    { status: "idle" },
  );
  const errors = state.status === "invalid" ? state.errors : {};
  const errorFor = (field: keyof typeof errors) => {
    const code = errors[field] as LeadErrorCode | undefined;
    return code ? tLead(`errors.${code}`) : null;
  };

  return (
    <form
      action={action}
      onSubmit={keepValuesOnSubmit(action)}
      className="grid gap-5"
      noValidate
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="planSlug" value={planSlug} />
      {partnerRef && <input type="hidden" name="ref" value={partnerRef} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClasses} htmlFor={`${id}-name`}>
            {t("studentName")}
          </label>
          <input
            id={`${id}-name`}
            name="name"
            defaultValue={values.name}
            required
            maxLength={80}
            autoComplete="name"
            aria-invalid={errorFor("name") ? true : undefined}
            className={fieldClasses}
          />
          {errorFor("name") && (
            <p className={errorClasses}>{errorFor("name")}</p>
          )}
        </div>

        <div>
          <p className={labelClasses}>{t("verifiedPhone")}</p>
          <p className="mt-1 flex min-h-12 items-center rounded-md border border-green-100 bg-green-50 px-3 font-medium text-green-800">
            {phone}
          </p>
        </div>

        <div>
          <label className={labelClasses} htmlFor={`${id}-email`}>
            {t("emailForReceipt")}
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            defaultValue={values.email}
            maxLength={120}
            autoComplete="email"
            placeholder={tLead("emailPlaceholder")}
            aria-invalid={errorFor("email") ? true : undefined}
            className={fieldClasses}
          />
          {errorFor("email") && (
            <p className={errorClasses}>{errorFor("email")}</p>
          )}
        </div>

        <div>
          <label className={labelClasses} htmlFor={`${id}-class`}>
            {tLead("classQualification")}
          </label>
          <select
            id={`${id}-class`}
            name="classQualification"
            defaultValue={values.classQualification}
            className={fieldClasses}
          >
            <option value="">{tLead("optional")}</option>
            {CLASS_QUALIFICATIONS.map((value) => (
              <option key={value} value={value}>
                {tLead(`classOptions.${value}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClasses} htmlFor={`${id}-course`}>
            {t("courseWanted")}
          </label>
          <input
            id={`${id}-course`}
            name="courseText"
            defaultValue={values.courseText}
            maxLength={100}
            placeholder={t("coursePlaceholder")}
            className={fieldClasses}
          />
        </div>

        <div className="sm:col-span-2">
          <label className={labelClasses} htmlFor={`${id}-city`}>
            {tLead("city")}
          </label>
          <input
            id={`${id}-city`}
            name="cityText"
            defaultValue={values.cityText}
            maxLength={80}
            placeholder={tLead("cityPlaceholder")}
            className={fieldClasses}
          />
        </div>
      </div>

      {/* The exact wording is stored with the lead as consent evidence. */}
      <div>
        <label className="flex gap-2 text-sm text-gray-700">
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
      </div>

      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-700">
          {t(`error_${state.reason}`)}
        </p>
      )}
      {state.status === "invalid" && (
        <p role="alert" className="text-sm text-red-700">
          {tLead("fixErrors")}
        </p>
      )}

      <Button type="submit" variant="gold" size="lg" block loading={pending}>
        <Lock aria-hidden="true" className="size-4" />
        {t("continueToPay", { price: formatRupees(priceRupees) })}
      </Button>
    </form>
  );
}
