import "server-only";

import { siteConfig } from "@/config/site";
import { db } from "@/lib/db";

import { sendEmail } from "./email";
import { assignmentEmail } from "./notice-text";

/**
 * "New students for you" (NOTIF-03): one email per partner per batch, right
 * after the admin assigns, adds or imports leads for them. Never throws:
 * the leads are already assigned, and an email problem must not undo that.
 * Until the email provider is set up, it is written to the server log.
 */
export async function notifyPartnerAssigned(
  partnerId: string,
  leadCodes: string[],
): Promise<void> {
  if (leadCodes.length === 0) return;
  try {
    const [partner, leads] = await Promise.all([
      db.user.findUnique({
        where: { id: partnerId },
        select: { name: true, email: true, status: true, role: true },
      }),
      db.lead.findMany({
        where: { code: { in: leadCodes }, assignedPartnerId: partnerId },
        orderBy: { createdAt: "desc" },
        select: {
          code: true,
          name: true,
          preferredCourseText: true,
          preferredCityText: true,
          preferredCourse: {
            select: {
              translations: { where: { locale: "en" }, select: { name: true } },
            },
          },
        },
      }),
    ]);
    if (
      !partner?.email ||
      partner.role !== "partner" ||
      partner.status !== "active" ||
      leads.length === 0
    ) {
      return;
    }
    const message = assignmentEmail(
      partner.name,
      leads.map((lead) => ({
        code: lead.code,
        name: lead.name,
        course:
          lead.preferredCourse?.translations[0]?.name ??
          lead.preferredCourseText,
        city: lead.preferredCityText,
      })),
      `${siteConfig.url.replace(/\/$/, "")}/partner`,
    );
    await sendEmail({ to: partner.email, ...message });
  } catch (error) {
    console.error("The new-students email could not be sent.", error);
  }
}

/** Several partners at once (an import shares rows between partners). */
export async function notifyPartnersAssigned(
  byPartner: Map<string, string[]>,
): Promise<void> {
  for (const [partnerId, codes] of byPartner) {
    await notifyPartnerAssigned(partnerId, codes);
  }
}
