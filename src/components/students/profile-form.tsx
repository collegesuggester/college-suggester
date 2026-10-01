"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";

import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import { languageNames } from "@/i18n/languages";
import { routing } from "@/i18n/routing";
import {
  type ProfileState,
  saveStudentProfile,
} from "@/lib/students/profile-actions";

const inputClasses =
  "mt-1 block min-h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-base focus:border-primary-500";

/** My Profile (DASH-02): name, optional email, language for messages. */
export function StudentProfileForm({
  values,
}: {
  values: { name: string; email: string | null; preferredLocale: string };
}) {
  const t = useTranslations("Student");
  const id = useId();
  const [state, action, pending] = useActionState<ProfileState, FormData>(
    saveStudentProfile,
    { status: "idle" },
  );
  const errors = state.status === "error" ? state.errors : {};

  return (
    <form
      action={action}
      onSubmit={keepValuesOnSubmit(action)}
      className="grid gap-5"
    >
      <div>
        <label
          htmlFor={`${id}-name`}
          className="block text-sm font-medium text-gray-700"
        >
          {t("nameLabel")}
        </label>
        <input
          id={`${id}-name`}
          name="name"
          defaultValue={values.name}
          required
          maxLength={80}
          autoComplete="name"
          aria-invalid={Boolean(errors.name)}
          className={inputClasses}
        />
        {errors.name && (
          <p className="mt-1 text-sm text-red-700">{t(errors.name)}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${id}-email`}
          className="block text-sm font-medium text-gray-700"
        >
          {t("emailLabel")}
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          defaultValue={values.email ?? ""}
          maxLength={254}
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
          className={inputClasses}
        />
        {errors.email && (
          <p className="mt-1 text-sm text-red-700">{t(errors.email)}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${id}-language`}
          className="block text-sm font-medium text-gray-700"
        >
          {t("languageLabel")}
        </label>
        <select
          id={`${id}-language`}
          name="preferredLocale"
          defaultValue={values.preferredLocale}
          className={inputClasses}
        >
          {routing.locales.map((locale) => (
            <option key={locale} value={locale}>
              {languageNames[locale]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-4">
        <Button type="submit" loading={pending}>
          {t("save")}
        </Button>
        {state.status === "saved" && (
          <p role="status" className="text-sm font-medium text-green-700">
            {t("saved")}
          </p>
        )}
      </div>
    </form>
  );
}
