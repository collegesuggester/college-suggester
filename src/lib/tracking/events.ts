/**
 * The three events the client tracks (TRK-01, TRK-02): a lead form sent, a
 * tap on Call, a tap on WhatsApp. Pure, so the rules are unit-tested; the
 * browser side that sends them is in components/tracking/.
 */

export const TRACKING_EVENTS = [
  "lead_submit",
  "call_click",
  "whatsapp_click",
] as const;

export type TrackingEvent = (typeof TRACKING_EVENTS)[number];

/** Which event a link stands for, from where it points; null for any other link. */
export function eventForHref(
  href: string | null | undefined,
): TrackingEvent | null {
  if (!href) return null;
  if (/^tel:/i.test(href)) return "call_click";
  if (
    /^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i.test(href)
  ) {
    return "whatsapp_click";
  }
  return null;
}

/** What Meta Pixel calls each event (its standard names where one fits). */
export function pixelCall(event: TrackingEvent): {
  kind: "track" | "trackCustom";
  name: string;
} {
  return event === "lead_submit"
    ? { kind: "track", name: "Lead" }
    : {
        kind: "trackCustom",
        name: event === "call_click" ? "CallClick" : "WhatsAppClick",
      };
}

/** "AW-123456789/AbCd_1234" for the Ads conversion, or null without both parts. */
export function adsSendTo(
  adsId: string | null,
  adsLabel: string | null,
): string | null {
  return adsId && adsLabel ? `${adsId}/${adsLabel}` : null;
}
