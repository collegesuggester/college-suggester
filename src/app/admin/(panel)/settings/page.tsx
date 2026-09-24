import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { JeeSettingForm } from "./jee-form";

export const metadata: Metadata = { title: "Settings" };

function read(value: unknown) {
  const setting =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const text = (item: unknown) =>
    typeof item === "number" || typeof item === "string" ? String(item) : "";
  return {
    candidates: text(setting.candidates),
    year: text(setting.year),
    sourceUrl: text(setting.sourceUrl),
  };
}

/** Numbers the website uses that change from year to year. */
export default async function SettingsPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const row = await db.siteSetting.findUnique({
    where: { key: "jee_main_candidates" },
    select: { value: true },
  });

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="text-xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-gray-600">
          Numbers the website uses that change from year to year.
        </p>
      </div>

      <section
        aria-labelledby="jee-heading"
        className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <h2 id="jee-heading" className="font-heading font-semibold text-ink">
          JEE Main candidates
        </h2>
        <p className="mt-1 mb-4 text-sm text-gray-600">
          How many candidates appeared in JEE Main. It turns a student&rsquo;s
          percentile into an approximate rank for the &ldquo;my JEE rank&rdquo;
          filter. Update it when the new result is out. Until it is filled in,
          students search by rank only.
        </p>
        <JeeSettingForm defaults={read(row?.value)} />
      </section>
    </div>
  );
}
