import {
  ArrowRight,
  BadgeCheck,
  GraduationCap,
  type LucideIcon,
  MessageCircle,
  Phone,
  Sparkles,
  Target,
  UserRoundCheck,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { telHref, whatsAppHref } from "@/lib/contact";
import { getStudentHome } from "@/lib/students/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("navDashboard") };
}

/**
 * The student's dashboard (DASH-02, DASH-03): their enquiry's progress and
 * their mentor — the partner working with them — to call or message.
 */
export default async function StudentDashboardPage() {
  const user = await getSignedInUser();
  const [t, home] = await Promise.all([
    getTranslations("Student"),
    user ? getStudentHome(user.id) : null,
  ]);
  if (!home) return null; // the layout already sent anyone else away

  const mentorCall = telHref(home.mentor?.phone);
  const mentorWhatsApp = whatsAppHref(home.mentor?.phone);
  const explore: {
    href: "/universities" | "/college-finder" | "/plans";
    label: string;
    icon: LucideIcon;
  }[] = [
    {
      href: "/universities",
      label: t("exploreUniversities"),
      icon: GraduationCap,
    },
    { href: "/college-finder", label: t("exploreFinder"), icon: Target },
    { href: "/plans", label: t("explorePlans"), icon: Sparkles },
  ];

  return (
    <div className="grid gap-6">
      <section className="relative isolate overflow-hidden rounded-2xl p-6 text-white shadow-xl bg-hero sm:p-8">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-dots" />
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          {t("welcome", { name: home.name })}
        </h1>
        <p className="mt-2 text-primary-100">{t("dashboardIntro")}</p>
        {home.verified && (
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm font-medium backdrop-blur-sm">
            <BadgeCheck aria-hidden="true" className="size-4 text-gold-300" />
            {t("verifiedNumber")}
          </p>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="enquiry-heading"
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
        >
          <h2 id="enquiry-heading" className="text-lg font-bold">
            {t("enquiryTitle")}
          </h2>
          {home.enquiry ? (
            <>
              <p className="mt-1 text-sm text-gray-500">
                {t("enquiryRef", { code: home.enquiry.code })}
              </p>
              <p className="mt-4 text-sm text-gray-500">{t("enquiryStatus")}</p>
              <p className="mt-1 rounded-xl bg-primary-50 px-4 py-3 font-semibold text-primary-800">
                {t(`status_${home.enquiry.status}`)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-gray-600">{t("noEnquiry")}</p>
              <Link
                href="/#enquire"
                className={buttonVariants({
                  variant: "gold",
                  className: "mt-4",
                })}
              >
                {t("startEnquiry")}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </>
          )}
        </section>

        <section
          aria-labelledby="mentor-heading"
          className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-800">
              <UserRoundCheck aria-hidden="true" className="size-5" />
            </span>
            <h2 id="mentor-heading" className="text-lg font-bold">
              {t("mentorTitle")}
            </h2>
          </div>
          {home.mentor ? (
            <>
              <p className="mt-4 text-lg font-semibold text-ink">
                {home.mentor.name}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {mentorCall && (
                  <a
                    href={mentorCall}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <Phone aria-hidden="true" className="size-4" />
                    {t("call")}
                  </a>
                )}
                {mentorWhatsApp && (
                  <a
                    href={mentorWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonVariants({ variant: "whatsapp" })}
                  >
                    <MessageCircle aria-hidden="true" className="size-4" />
                    {t("whatsApp")}
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="mt-4 text-gray-600">{t("mentorPending")}</p>
          )}
        </section>
      </div>

      <section aria-labelledby="explore-heading">
        <h2 id="explore-heading" className="text-lg font-bold">
          {t("exploreTitle")}
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {explore.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lift"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="font-semibold text-ink group-hover:text-primary-700">
                  {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
