"use client";

import { useEffect } from "react";

import {
  eventForHref,
  pixelCall,
  type TrackingEvent,
} from "@/lib/tracking/events";

type Analytics = {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
};

/**
 * Sends one event to every tool that is loaded (TRK-01, TRK-02): the data
 * layer (Tag Manager), Meta Pixel, and — for a lead — the Google Ads
 * conversion. Whatever isn't loaded is simply skipped.
 */
export function sendTrackingEvent(
  event: TrackingEvent,
  adsSendTo: string | null = null,
) {
  const w = window as unknown as Analytics;
  try {
    (w.dataLayer ??= []).push({ event });
    if (w.fbq) {
      const { kind, name } = pixelCall(event);
      w.fbq(kind, name);
    }
    if (event === "lead_submit" && adsSendTo && w.gtag) {
      w.gtag("event", "conversion", { send_to: adsSendTo });
    }
  } catch {
    // Tracking must never break the page.
  }
}

/** Listens for taps on Call and WhatsApp links anywhere on the site. */
export function TrackingEvents() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      const name = eventForHref(link?.getAttribute("href"));
      if (name) sendTrackingEvent(name);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}

/**
 * Fires `lead_submit` once when a lead form has been sent (the thank-you
 * page). The reference is remembered for the tab, so a refresh or the back
 * button doesn't count the same lead twice.
 */
export function LeadSubmitEvent({
  reference,
  adsSendTo,
}: {
  reference: string | null;
  adsSendTo: string | null;
}) {
  useEffect(() => {
    const key = `lead_submit:${reference ?? "none"}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage blocked: better to count it once too often than never.
    }
    sendTrackingEvent("lead_submit", adsSendTo);
  }, [reference, adsSendTo]);

  return null;
}
