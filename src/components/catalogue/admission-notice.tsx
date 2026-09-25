import { getTranslations } from "next-intl/server";

import { admissionCycle } from "@/lib/catalogue/format";
import { getAdmissionYear } from "@/lib/content/site-settings";

/**
 * "Fees and eligibility are approximate and subject to the 2026-27 university
 * notification." Shown wherever fees or eligibility appear, because a college
 * can change both between admission cycles. The cycle follows the admission
 * year the client sets in Settings.
 */
export async function AdmissionNotice({ className }: { className?: string }) {
  const [t, year] = await Promise.all([
    getTranslations("Catalogue"),
    getAdmissionYear(),
  ]);
  return (
    <p className={className ?? "text-xs text-gray-500"}>
      {t("approxNotice", { cycle: admissionCycle(year) })}
    </p>
  );
}
