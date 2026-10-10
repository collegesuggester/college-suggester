import { ArrowRight, Bookmark, Scale } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UniversityCard } from "@/components/catalogue/university-card";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getSignedInUser } from "@/lib/auth/session";
import { listShortlist } from "@/lib/students/shortlist";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("navColleges") };
}

/**
 * My Colleges (DASH-02): the universities the student saved, newest first,
 * as the same cards the university list shows. Two or three can be compared
 * side by side; their mentor sees this list on the lead.
 */
export default async function StudentCollegesPage({
  params,
}: PageProps<"/[locale]/student/colleges">) {
  const { locale } = await params;
  const user = await getSignedInUser();
  const [t, colleges] = await Promise.all([
    getTranslations("Student"),
    user ? listShortlist(user.id, locale) : [],
  ]);
  // Up to three side by side, newest saved first.
  const toCompare = colleges.slice(0, 3);
  const compareHref = `/compare?${toCompare
    .map((college, index) => `${"abc"[index]}=${college.slug}`)
    .join("&")}`;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("collegesTitle")}</h1>
          <p className="mt-1 text-gray-600">{t("collegesIntro")}</p>
        </div>
        {toCompare.length >= 2 && (
          <Link
            href={compareHref}
            className={buttonVariants({ variant: "outline" })}
          >
            <Scale aria-hidden="true" className="size-4" />
            {toCompare.length === 3
              ? t("compareFirstThree")
              : t("compareFirstTwo")}
          </Link>
        )}
      </div>

      {colleges.length === 0 ? (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs sm:p-10">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <Bookmark aria-hidden="true" className="size-6" />
          </span>
          <p className="mt-4 text-gray-700">{t("noColleges")}</p>
          <Link
            href="/universities"
            className={buttonVariants({ variant: "gold", className: "mt-5" })}
          >
            {t("browseUniversities")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      ) : (
        <ul
          aria-label={t("collegesTitle")}
          className="grid gap-5 sm:grid-cols-2"
        >
          {colleges.map((college) => (
            <li key={college.slug}>
              <UniversityCard university={college} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
