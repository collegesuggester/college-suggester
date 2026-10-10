import { BadgeCheck, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AcademicsForm } from "@/components/students/academics-form";
import { StudentProfileForm } from "@/components/students/profile-form";
import { getSignedInUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/contact";
import { getStudentHome } from "@/lib/students/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("profileTitle") };
}

/**
 * My Profile (DASH-02): the student's details, then their academic details
 * (on their enquiry, for their mentor). The mobile number is shown, not
 * editable.
 */
export default async function StudentProfilePage() {
  const user = await getSignedInUser();
  const [t, home] = await Promise.all([
    getTranslations("Student"),
    user ? getStudentHome(user.id) : null,
  ]);
  if (!home) return null;

  return (
    <div className="grid gap-6">
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-bold">{t("profileTitle")}</h1>
        <p className="mt-1 text-gray-600">{t("profileIntro")}</p>

        <p className="mt-6 flex flex-wrap items-center gap-2 rounded-xl bg-surface-alt px-4 py-3 text-sm">
          <Smartphone aria-hidden="true" className="size-4 text-primary-700" />
          <span className="text-gray-500">{t("phoneLabel")}:</span>
          <span className="font-semibold text-ink">
            {formatPhone(home.phone)}
          </span>
          {home.verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
              <BadgeCheck aria-hidden="true" className="size-3.5" />
              {t("verifiedNumber")}
            </span>
          )}
        </p>

        <div className="mt-6 max-w-lg">
          <StudentProfileForm
            values={{
              name: home.name,
              email: home.email,
              preferredLocale: home.preferredLocale,
            }}
          />
        </div>
      </section>

      <section
        aria-labelledby="academics-heading"
        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <h2 id="academics-heading" className="text-xl font-bold">
          {t("academicsTitle")}
        </h2>
        {home.academics ? (
          <>
            <p className="mt-1 text-gray-600">{t("academicsIntro")}</p>
            <div className="mt-6 max-w-2xl">
              <AcademicsForm values={home.academics} />
            </div>
          </>
        ) : (
          <p className="mt-2 text-gray-600">{t("academicsNoEnquiry")}</p>
        )}
      </section>
    </div>
  );
}
