import "server-only";

import { formatPhone } from "@/lib/contact";

/**
 * "A new lead has arrived" for the client (NOTIF-02, interim).
 *
 * Sending is isolated here so switching provider later is one file. Until the
 * client has a domain and an email provider, alerts are written to the server
 * log instead — the lead is already safely in the database, and an alert that
 * can't be sent must never cost us the enquiry.
 *
 * WhatsApp alerts arrive in Phase 2 with the Cloud API.
 */

export type LeadAlert = {
  code: string;
  name: string;
  phone: string;
  isNew: boolean;
  enquiryCount: number;
  formType: string;
  sourcePage: string | null;
  sourceChannel: string;
};

function alertText(lead: LeadAlert): string {
  const lines = [
    lead.isNew
      ? `New lead ${lead.code}`
      : `${lead.code} enquired again (enquiry ${lead.enquiryCount})`,
    `Name: ${lead.name}`,
    `Phone: ${formatPhone(lead.phone) ?? lead.phone}`,
    `Form: ${lead.formType}`,
    `Channel: ${lead.sourceChannel}`,
    lead.sourcePage ? `Page: ${lead.sourcePage}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * Never throws and never rejects: the caller has already saved the lead, and a
 * notification problem must not turn a successful enquiry into an error page.
 */
export async function sendNewLeadAlert(lead: LeadAlert): Promise<void> {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const to = process.env.LEAD_ALERT_EMAIL;
    const from = process.env.LEAD_ALERT_FROM;

    if (!apiKey || !to || !from) {
      console.info(`[lead alert — email not configured]\n${alertText(lead)}`);
      return;
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: to.split(",").map((address) => address.trim()),
        subject: lead.isNew
          ? `New lead ${lead.code} — ${lead.name}`
          : `${lead.name} enquired again (${lead.code})`,
        text: alertText(lead),
      }),
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      console.error(
        `Lead alert for ${lead.code} was not accepted (${response.status}).`,
      );
    }
  } catch (error) {
    console.error(`Lead alert for ${lead.code} could not be sent.`, error);
  }
}
