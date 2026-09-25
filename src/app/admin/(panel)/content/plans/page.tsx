import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { PlansEditor } from "./plans-editor";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const rows = await db.plan.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      tier: true,
      pricePaise: true,
      includesDedicatedMentor: true,
      isMostPopular: true,
      visibility: true,
      translations: { where: { locale: "en" } },
    },
  });
  const plans = rows.map((row) => {
    const text = row.translations[0];
    return {
      id: row.id,
      tier: row.tier,
      name: text?.name ?? row.tier,
      tagline: text?.tagline ?? "",
      priceRupees: Math.round(row.pricePaise / 100),
      features: (text?.features ?? []).join("\n"),
      termsText: text?.termsText ?? "",
      includesDedicatedMentor: row.includesDedicatedMentor,
      isMostPopular: row.isMostPopular,
      visible: row.visibility === "live",
    };
  });

  return (
    <div className="grid max-w-3xl gap-4">
      <div>
        <Link
          href="/admin/content"
          className="text-sm font-medium text-primary-700"
        >
          ← Content
        </Link>
        <h1 className="mt-2 text-xl font-bold">Plans</h1>
        <p className="mt-1 text-sm text-gray-600">
          What each plan says and costs. Online payment arrives later; until
          then “Get started” sends the student to a counsellor.
        </p>
      </div>
      <PlansEditor plans={plans} />
    </div>
  );
}
