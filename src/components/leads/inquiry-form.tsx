"use client";

import { useTranslations } from "next-intl";
import {
  useActionState,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
} from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { TurnstileWidget } from "@/components/security/turnstile-widget";
import { Button, buttonVariants } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { FEE_BANDS } from "@/lib/catalogue/fee-bands";
import { cn } from "@/lib/cn";
import {
  CLASS_QUALIFICATIONS,
  type LeadErrorCode,
  type LeadFormType,
} from "@/lib/leads/lead-schema";
import { submitLead, type LeadFormState } from "@/lib/leads/submit-lead-action";

/**
 * The lead form (HOME-04, GLB-03, LEAD-01).
 *
 * Two steps, as the mockup review asked for (G1): what the student is looking
 * for, then how to reach them. The mockup's hero form had no name or mobile
 * field, so it could not have captured a lead at all.
 *
 * It is one real <form> posting to a Server Action, so it works before
 * JavaScript loads — the second step is only folded away once the page has
 * hydrated. Validation runs again on the server, which is what actually
 * decides; these messages just save the student a round trip.
 */

export type InquiryFormProps = {
  formType: LeadFormType;
  locale: string;
  /** The exact wording being agreed to, from the database (DPDP evidence). */
  consentText: string;
  courses: { value: string; label: string }[];
  sourcePage: string;
  universitySlug?: string;
  landingSlug?: string;
  planSlug?: string;
  /** Pre-selects the course, on a course page. */
  courseSlug?: string;
  /** Marketing parameters from the current address, carried through the form. */
  attribution?: Record<string, string>;
  turnstileSiteKey?: string | null;
  /** This page's CSP nonce, for the bot check's script. */
  nonce?: string;
  /**
   * Where to send the student afterwards. The college finder sends them to
   * their list; everything else says thank you. Either way the page is reached
   * with the student's own reference, so it survives a refresh.
   */
  successPath?: string;
  className?: string;
};

/** Nothing ever changes, so this only distinguishes server from browser. */
const subscribeToNothing = () => () => {};

const fieldClasses =
  "min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-[15px] text-gray-800 focus:border-primary-500";
const labelClasses = "block text-sm font-medium text-gray-700";
const errorClasses = "mt-1 text-sm text-red-700";

export function InquiryForm({
  formType,
  locale,
  consentText,
  courses,
  sourcePage,
  universitySlug,
  landingSlug,
  planSlug,
  courseSlug,
  attribution = {},
  turnstileSiteKey = null,
  nonce,
  successPath = "/thank-you",
  className,
}: InquiryFormProps) {
  const t = useTranslations("LeadForm");
  // The budget bands are the college list's fee bands, with the same labels.
  const tBands = useTranslations("Universities");
  const router = useRouter();
  const formId = useId();

  const [state, formAction, pending] = useActionState<LeadFormState, FormData>(
    submitLead,
    { status: "idle" },
  );

  // Both steps are in the page for visitors without JavaScript. Once React has
  // taken over — which is what this reads, without an effect — the second step
  // waits until the first is filled in.
  const enhanced = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const [step, setStep] = useState<1 | 2>(1);
  const [sameWhatsApp, setSameWhatsApp] = useState(true);

  useEffect(() => {
    if (state.status === "success") {
      router.push(`${successPath}?ref=${encodeURIComponent(state.leadCode)}`);
    }
  }, [state, router, successPath]);

  const errors = state.status === "invalid" ? state.errors : {};
  const errorFor = (field: keyof typeof errors) => {
    const code = errors[field] as LeadErrorCode | undefined;
    return code ? t(`errors.${code}`) : null;
  };

  // A rejected submission always shows the contact step, where the mistakes are.
  const showStep = (which: 1 | 2) => {
    if (!enhanced) return true;
    if (state.status === "invalid") return which === 2;
    return step === which;
  };
  const field = (name: string) => `${formId}-${name}`;

  return (
    <form
      action={formAction}
      // A rejected enquiry must not empty the form (see keepValuesOnSubmit).
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className={cn(
        "rounded-xl border border-gray-200 bg-white p-4 shadow-lg sm:p-6",
        className,
      )}
    >
      <h2 className="font-heading text-xl font-bold text-ink">
        {t("heading")}
      </h2>
      <p className="mt-1 text-sm text-gray-600">{t("subheading")}</p>

      {/* Context the student never sees, but the CRM needs. */}
      <input type="hidden" name="formType" value={formType} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourcePage" value={sourcePage} />
      {landingSlug && (
        <input type="hidden" name="landingSlug" value={landingSlug} />
      )}
      {universitySlug && (
        <input type="hidden" name="universitySlug" value={universitySlug} />
      )}
      {planSlug && <input type="hidden" name="planSlug" value={planSlug} />}
      {Object.entries(attribution).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}

      <fieldset className={cn("mt-4", !showStep(1) && "hidden")}>
        <legend className="sr-only">{t("step1Legend")}</legend>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClasses} htmlFor={field("course")}>
              {t("course")}
            </label>
            <select
              id={field("course")}
              name="courseSlug"
              defaultValue={courseSlug ?? ""}
              className={`${fieldClasses} mt-1`}
            >
              <option value="">{t("courseAny")}</option>
              {courses.map((course) => (
                <option key={course.value} value={course.value}>
                  {course.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("city")}>
              {t("city")}
            </label>
            <input
              id={field("city")}
              name="cityText"
              type="text"
              autoComplete="address-level2"
              placeholder={t("cityPlaceholder")}
              className={`${fieldClasses} mt-1`}
            />
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("percentage")}>
              {t("percentage")}
            </label>
            <input
              id={field("percentage")}
              name="percentage"
              type="text"
              inputMode="decimal"
              placeholder={t("percentagePlaceholder")}
              aria-describedby={
                errorFor("percentage") ? field("percentage-error") : undefined
              }
              className={`${fieldClasses} mt-1`}
            />
            {errorFor("percentage") && (
              <p id={field("percentage-error")} className={errorClasses}>
                {errorFor("percentage")}
              </p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("budget")}>
              {t("budget")}
            </label>
            <select
              id={field("budget")}
              name="budget"
              className={`${fieldClasses} mt-1`}
            >
              <option value="">{t("budgetAny")}</option>
              {FEE_BANDS.map((band) => (
                <option key={band} value={band}>
                  {tBands(`feeBand.${band}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {enhanced && (
          <Button
            type="button"
            size="lg"
            block
            className="mt-4"
            onClick={() => setStep(2)}
          >
            {t("continue")}
          </Button>
        )}
      </fieldset>

      <fieldset className={cn("mt-4", !showStep(2) && "hidden")}>
        <legend className="text-sm font-semibold text-ink">
          {t("step2Legend")}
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
              placeholder={t("namePlaceholder")}
              aria-invalid={errorFor("name") ? true : undefined}
              aria-describedby={
                errorFor("name") ? field("name-error") : undefined
              }
              className={`${fieldClasses} mt-1`}
            />
            {errorFor("name") && (
              <p id={field("name-error")} className={errorClasses}>
                {errorFor("name")}
              </p>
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
              aria-invalid={errorFor("phone") ? true : undefined}
              aria-describedby={
                errorFor("phone") ? field("phone-error") : undefined
              }
              className={`${fieldClasses} mt-1`}
            />
            {errorFor("phone") && (
              <p id={field("phone-error")} className={errorClasses}>
                {errorFor("phone")}
              </p>
            )}
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("class")}>
              {t("classQualification")}
            </label>
            <select
              id={field("class")}
              name="classQualification"
              className={`${fieldClasses} mt-1`}
            >
              <option value="">{t("optional")}</option>
              {CLASS_QUALIFICATIONS.map((value) => (
                <option key={value} value={value}>
                  {t(`classOptions.${value}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="flex min-h-11 items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                name="whatsappSameAsPhone"
                checked={sameWhatsApp}
                onChange={(event) => setSameWhatsApp(event.target.checked)}
                className="size-4"
              />
              {t("whatsappSame")}
            </label>
          </div>

          {!sameWhatsApp && (
            <div>
              <label className={labelClasses} htmlFor={field("whatsapp")}>
                {t("whatsappPhone")}
              </label>
              <input
                id={field("whatsapp")}
                name="whatsappPhone"
                type="tel"
                inputMode="numeric"
                placeholder={t("phonePlaceholder")}
                className={`${fieldClasses} mt-1`}
              />
              {errorFor("whatsappPhone") && (
                <p className={errorClasses}>{errorFor("whatsappPhone")}</p>
              )}
            </div>
          )}

          <div>
            <label className={labelClasses} htmlFor={field("exam")}>
              {t("entranceExam")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("exam")}
              name="entranceExam"
              type="text"
              placeholder={t("entranceExamPlaceholder")}
              className={`${fieldClasses} mt-1`}
            />
          </div>

          <div>
            <label className={labelClasses} htmlFor={field("email")}>
              {t("email")}{" "}
              <span className="font-normal text-gray-500">
                ({t("optional")})
              </span>
            </label>
            <input
              id={field("email")}
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t("emailPlaceholder")}
              aria-invalid={errorFor("email") ? true : undefined}
              className={`${fieldClasses} mt-1`}
            />
            {errorFor("email") && (
              <p className={errorClasses}>{errorFor("email")}</p>
            )}
          </div>
        </div>

        {/* The exact wording is stored with the lead as consent evidence. */}
        <label className="mt-4 flex gap-2 text-sm text-gray-700">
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

        <div className="mt-4 flex flex-wrap gap-3">
          {enhanced && (
            <button
              type="button"
              onClick={() => setStep(1)}
              className={buttonVariants({ variant: "ghost" })}
            >
              {t("back")}
            </button>
          )}
          <Button type="submit" variant="cta" size="lg" loading={pending}>
            {pending ? t("submitting") : t("submit")}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
