import { Settings } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/contact";
import {
  getAdmissionYear,
  getBusinessDetails,
  getContactDetails,
  getHomepageStatRows,
  getTracking,
} from "@/lib/content/site-settings";
import { db } from "@/lib/db";

import { JeeSettingForm } from "./jee-form";
import {
  AdmissionYearForm,
  BusinessForm,
  ContactForm,
  StatsForm,
  TrackingForm,
} from "./site-forms";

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

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
    >
      <h2 id={id} className="font-heading font-semibold text-ink">
        {title}
      </h2>
      <p className="mt-1 mb-4 text-sm text-gray-600">{intro}</p>
      {children}
    </section>
  );
}

/** The numbers and IDs the website uses, edited here (A19). */
export default async function SettingsPage() {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }
  const canSite = can(user.role, "settings.write");

  const [jee, contact, year, stats, tracking, business] = await Promise.all([
    db.siteSetting.findUnique({
      where: { key: "jee_main_candidates" },
      select: { value: true },
    }),
    canSite ? getContactDetails() : null,
    canSite ? getAdmissionYear() : null,
    canSite ? getHomepageStatRows() : [],
    canSite ? getTracking() : null,
    canSite ? getBusinessDetails() : null,
  ]);

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader
        icon={Settings}
        title="Settings"
        description="The numbers and IDs the website uses. A change is live straight away."
      />

      {contact && (
        <Section
          id="contact-heading"
          title="Contact details"
          intro="Shown in the header, footer and the phone bar. A button appears only when its number is filled in."
        >
          <ContactForm
            defaults={{
              phone: formatPhone(contact.phone) ?? "",
              whatsapp: formatPhone(contact.whatsapp) ?? "",
              email: contact.email ?? "",
              address: contact.address ?? "",
            }}
          />
        </Section>
      )}

      {year !== null && (
        <Section
          id="year-heading"
          title="Admission year"
          intro="The year in “Admission 2026” links and pages."
        >
          <AdmissionYearForm year={year} />
        </Section>
      )}

      {canSite && (
        <Section
          id="stats-heading"
          title="Homepage numbers"
          intro="Up to four figures, like “2,000+ students guided”. Only enter figures that are true today: a row is shown only when you tick it."
        >
          <StatsForm stats={stats} />
        </Section>
      )}

      {tracking && (
        <Section
          id="tracking-heading"
          title="Tracking and advertising"
          intro="Paste the IDs from Google and Meta. Nothing is loaded for a box that is empty."
        >
          <TrackingForm
            defaults={{
              gtmId: tracking.gtmId ?? "",
              ga4Id: tracking.ga4Id ?? "",
              pixelId: tracking.pixelId ?? "",
              adsId: tracking.adsId ?? "",
              adsLabel: tracking.adsLabel ?? "",
            }}
          />
        </Section>
      )}

      {business && (
        <Section
          id="business-heading"
          title="Business details for receipts"
          intro="Printed on every payment's PDF. Without a GSTIN, students get a payment receipt; with one, a tax invoice with GST taken out of the price. A document already given out never changes: your CA should check these before the first payment."
        >
          <BusinessForm
            defaults={{
              ...business,
              gstRate: String(business.gstRate),
            }}
          />
        </Section>
      )}

      <Section
        id="jee-heading"
        title="JEE Main candidates"
        intro="How many candidates appeared in JEE Main. It turns a student's percentile into an approximate rank for the “my JEE rank” filter. Update it when the new result is out. Until it is filled in, students search by rank only."
      >
        <JeeSettingForm defaults={read(jee?.value)} />
      </Section>
    </div>
  );
}
