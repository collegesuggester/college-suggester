"use client";

import { useActionState } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  saveAdmissionYear,
  saveBusiness,
  saveContact,
  saveStats,
  saveTracking,
  type SettingsState,
} from "@/lib/content/settings-actions";
import { type HomepageStat, STAT_SLOTS } from "@/lib/content/settings-forms";

import { Field, inputClasses } from "../form-parts";

function Message({ state }: { state: SettingsState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  if (state.status === "saved") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

function text(props: React.ComponentProps<"input">) {
  return <input type="text" className={inputClasses} {...props} />;
}

function errorsOf(state: SettingsState): Record<string, string> {
  return state.status === "error" ? (state.errors ?? {}) : {};
}

export function ContactForm({
  defaults,
}: {
  defaults: {
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
  };
}) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    saveContact,
    { status: "idle" },
  );
  const errors = errorsOf(state);

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field
        name="phone"
        idPrefix="contact"
        label="Phone number"
        hint="Shown in the header and footer, and behind the Call buttons."
        error={errors.phone}
        defaultValue={defaults.phone}
        input={(props) => (
          <input
            type="tel"
            inputMode="tel"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="whatsapp"
        idPrefix="contact"
        label="WhatsApp number"
        hint="Behind the WhatsApp buttons."
        error={errors.whatsapp}
        defaultValue={defaults.whatsapp}
        input={(props) => (
          <input
            type="tel"
            inputMode="tel"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="email"
        idPrefix="contact"
        label="Email"
        error={errors.email}
        defaultValue={defaults.email}
        input={(props) => (
          <input type="email" className={inputClasses} {...props} />
        )}
      />
      <Field
        name="address"
        idPrefix="contact"
        label="Address"
        error={errors.address}
        defaultValue={defaults.address}
        input={text}
      />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save contact details
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function AdmissionYearForm({ year }: { year: number }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    saveAdmissionYear,
    { status: "idle" },
  );
  const errors = errorsOf(state);

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="flex flex-wrap items-end gap-4"
    >
      <div className="w-40">
        <Field
          name="year"
          idPrefix="admission"
          label="Admission year"
          error={errors.year}
          defaultValue={String(year)}
          input={(props) => (
            <input
              type="text"
              inputMode="numeric"
              className={inputClasses}
              {...props}
            />
          )}
        />
      </div>
      <Button type="submit" loading={pending}>
        Save year
      </Button>
      <Message state={state} />
    </form>
  );
}

export function StatsForm({ stats }: { stats: HomepageStat[] }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    saveStats,
    { status: "idle" },
  );
  const errors = errorsOf(state);

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4"
    >
      {Array.from({ length: STAT_SLOTS }, (_, index) => {
        const slot = index + 1;
        const stat = stats[index];
        return (
          <div
            key={slot}
            className="grid items-end gap-3 sm:grid-cols-[10rem_1fr_auto]"
          >
            <Field
              name={`value${slot}`}
              idPrefix="stat"
              label={`Number ${slot}`}
              error={errors[`value${slot}`]}
              defaultValue={stat?.value ?? ""}
              input={text}
            />
            <Field
              name={`label${slot}`}
              idPrefix="stat"
              label={`Words ${slot}`}
              error={errors[`label${slot}`]}
              defaultValue={stat?.label ?? ""}
              input={text}
            />
            <label className="flex min-h-11 items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                name={`show${slot}`}
                defaultChecked={stat?.show ?? false}
                className="size-5"
              />
              Show on the homepage
            </label>
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          Save numbers
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function TrackingForm({
  defaults,
}: {
  defaults: {
    gtmId: string;
    ga4Id: string;
    pixelId: string;
    adsId: string;
    adsLabel: string;
  };
}) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    saveTracking,
    { status: "idle" },
  );
  const errors = errorsOf(state);

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field
        name="gtmId"
        idPrefix="tracking"
        label="Google Tag Manager ID"
        hint="Looks like GTM-ABC1234. Leave empty to switch off."
        error={errors.gtmId}
        defaultValue={defaults.gtmId}
        input={text}
      />
      <Field
        name="ga4Id"
        idPrefix="tracking"
        label="Google Analytics 4 ID"
        hint="Looks like G-ABC123XYZ4. Not needed if it is set up inside Tag Manager."
        error={errors.ga4Id}
        defaultValue={defaults.ga4Id}
        input={text}
      />
      <Field
        name="pixelId"
        idPrefix="tracking"
        label="Meta Pixel ID"
        hint="15 or 16 digits."
        error={errors.pixelId}
        defaultValue={defaults.pixelId}
        input={text}
      />
      <Field
        name="adsId"
        idPrefix="tracking"
        label="Google Ads ID"
        hint="Looks like AW-123456789."
        error={errors.adsId}
        defaultValue={defaults.adsId}
        input={text}
      />
      <Field
        name="adsLabel"
        idPrefix="tracking"
        label="Google Ads conversion label"
        hint="For the form-submitted conversion."
        error={errors.adsLabel}
        defaultValue={defaults.adsLabel}
        input={text}
      />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save tracking
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function BusinessForm({
  defaults,
}: {
  defaults: {
    legalName: string;
    address: string;
    state: string;
    gstin: string;
    sac: string;
    gstRate: string;
    invoicePrefix: string;
  };
}) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    saveBusiness,
    { status: "idle" },
  );
  const errors = errorsOf(state);

  return (
    <form
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field
        name="legalName"
        idPrefix="business"
        label="Business name"
        hint="As on the GST registration. Empty: “College Suggester”."
        error={errors.legalName}
        defaultValue={defaults.legalName}
        input={text}
      />
      <Field
        name="gstin"
        idPrefix="business"
        label="GSTIN"
        hint="Leave empty if not registered: students then get a payment receipt."
        error={errors.gstin}
        defaultValue={defaults.gstin}
        input={(props) => (
          <input
            type="text"
            maxLength={15}
            autoCapitalize="characters"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <div className="sm:col-span-2">
        <Field
          name="address"
          idPrefix="business"
          label="Business address"
          hint="Empty: the address under Contact details."
          error={errors.address}
          defaultValue={defaults.address}
          input={text}
        />
      </div>
      <Field
        name="state"
        idPrefix="business"
        label="State"
        hint="Where the business is registered, e.g. Odisha."
        error={errors.state}
        defaultValue={defaults.state}
        input={text}
      />
      <Field
        name="sac"
        idPrefix="business"
        label="SAC code"
        hint="6 digits, for the service you sell. Ask your CA."
        error={errors.sac}
        defaultValue={defaults.sac}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="gstRate"
        idPrefix="business"
        label="GST rate (%)"
        hint="Plan prices include it. Usually 18."
        error={errors.gstRate}
        defaultValue={defaults.gstRate}
        input={(props) => (
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            className={inputClasses}
            {...props}
          />
        )}
      />
      <Field
        name="invoicePrefix"
        idPrefix="business"
        label="Number prefix"
        hint="Up to 4 letters: CS gives CS/2627/000001."
        error={errors.invoicePrefix}
        defaultValue={defaults.invoicePrefix}
        input={(props) => (
          <input
            type="text"
            maxLength={4}
            autoCapitalize="characters"
            className={inputClasses}
            {...props}
          />
        )}
      />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          Save business details
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}
