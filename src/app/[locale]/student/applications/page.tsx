import { ArrowRight, ClipboardList, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { listStudentApplications } from "@/lib/applications/applications";
import type { ApplicationStatus } from "@/lib/applications/rules";
import { getSignedInUser } from "@/lib/auth/session";
import { cn } from "@/lib/cn";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("navApplications") };
}

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  shortlisted: "bg-gray-100 text-gray-800",
  applied: "bg-primary-100 text-primary-800",
  offer_received: "bg-amber-100 text-amber-800",
  admitted: "bg-green-100 text-green-800",
  rejected: "bg-gray-100 text-gray-800",
  withdrawn: "bg-violet-100 text-violet-800",
};

/**
 * My Applications (DASH-02): where each admission application has got to,
 * as the student's mentor records it, with any note they left.
 */
export default async function StudentApplicationsPage({
  params,
}: PageProps<"/[locale]/student/applications">) {
  const { locale } = await params;
  const user = await getSignedInUser();
  const [t, applications] = await Promise.all([
    getTranslations("Student"),
    user ? listStudentApplications(user.id) : [],
  ]);
  const day = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("applicationsTitle")}</h1>
        <p className="mt-1 text-gray-600">{t("applicationsIntro")}</p>
      </div>

      {applications.length === 0 ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs sm:p-10">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <ClipboardList aria-hidden="true" className="size-6" />
          </span>
          <p className="mt-4 text-gray-700">{t("noApplications")}</p>
          <Link
            href="/student/colleges"
            className={buttonVariants({ variant: "gold", className: "mt-5" })}
          >
            {t("navColleges")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      ) : (
        <ul aria-label={t("applicationsTitle")} className="grid gap-3">
          {applications.map((application) => (
            <li
              key={application.id}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  {application.universityLive ? (
                    <Link
                      href={`/universities/${application.universitySlug}`}
                      className="font-semibold text-ink hover:text-primary-700"
                    >
                      {application.universityName}
                    </Link>
                  ) : (
                    <p className="font-semibold text-ink">
                      {application.universityName}
                    </p>
                  )}
                  {application.courseText && (
                    <p className="mt-0.5 text-sm text-gray-600">
                      {application.courseText}
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    STATUS_STYLES[application.status],
                  )}
                >
                  {t(`application_${application.status}`)}
                </span>
              </div>
              {application.note && (
                <p className="mt-3 flex gap-2 rounded-xl bg-surface-alt px-3 py-2 text-sm text-gray-700">
                  <MessageSquareText
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary-700"
                  />
                  <span>
                    <span className="font-medium">{t("mentorNote")}</span>{" "}
                    {application.note}
                  </span>
                </p>
              )}
              <p className="mt-2 text-xs text-gray-500">
                {t("updatedOn", { date: day.format(application.updatedAt) })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
