"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { setShortlisted } from "@/lib/students/shortlist-actions";

/**
 * "Save to My colleges" on a university's page (DASH-02). A visitor who
 * isn't signed in as a student is sent to the OTP sign-in and comes straight
 * back here. The button changes at once; if the server refuses, it changes
 * back and says why.
 */
export function SaveCollegeButton({
  slug,
  signedIn,
  initiallySaved,
  className,
}: {
  slug: string;
  /** Signed in as a student. */
  signedIn: boolean;
  initiallySaved: boolean;
  className?: string;
}) {
  const t = useTranslations("Student");
  const [saved, setSaved] = useState(initiallySaved);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const classes = buttonVariants({
    variant: "glass",
    size: "lg",
    className: cn(saved && "bg-white/25", className),
  });

  if (!signedIn) {
    return (
      <Link
        href={`/login/student?next=/universities/${slug}`}
        className={classes}
      >
        <Bookmark aria-hidden="true" className="size-5" />
        {t("saveCollege")}
      </Link>
    );
  }

  function toggle() {
    const next = !saved;
    setSaved(next);
    setProblem(null);
    start(async () => {
      const result = await setShortlisted(slug, next);
      if (result.status !== "ok") {
        setSaved(!next);
        setProblem(
          result.reason === "tooMany" ? t("saveTooMany") : t("saveFailed"),
        );
      }
    });
  }

  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={saved}
        className={classes}
      >
        <Icon aria-hidden="true" className="size-5" />
        {saved ? t("savedCollege") : t("saveCollege")}
      </button>
      {problem && (
        <span role="alert" className="mt-1 text-sm text-gold-300">
          {problem}
        </span>
      )}
    </span>
  );
}
