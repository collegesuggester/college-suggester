/**
 * Where a lead came from (TRK-03, LEAD-01).
 *
 * Captured automatically on the form and stored with the lead, so the client
 * can see which channel their money is working in. First touch wins: a student
 * who arrives from Instagram and later returns directly stays an Instagram
 * lead, because Instagram is what earned the enquiry.
 *
 * Pure, so the guessing rules are unit-tested rather than trusted.
 */

export const SOURCE_CHANNELS = [
  "google",
  "instagram",
  "facebook",
  "youtube",
  "organic",
  "referral",
  "walk_in",
  "phone_call",
  "partner",
  "direct",
  "other",
] as const;

export type SourceChannel = (typeof SOURCE_CHANNELS)[number];

export type Attribution = {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
  gclid: string | null;
  fbclid: string | null;
  referrer: string | null;
  sourceChannel: SourceChannel;
};

/** Marketing parameters are free text from outside; keep them short and tidy. */
const MAX_LENGTH = 200;

function text(value: string | string[] | undefined | null): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = first?.trim().slice(0, MAX_LENGTH);
  return trimmed ? trimmed : null;
}

function hostOf(referrer: string | null): string | null {
  if (!referrer) return null;
  try {
    return new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null; // a referrer that isn't a URL tells us nothing
  }
}

function channelFromHost(host: string): SourceChannel | null {
  if (host.includes("google.")) return "organic"; // a click from search results
  if (host.includes("youtube.")) return "youtube";
  if (host.includes("instagram.")) return "instagram";
  if (host.includes("facebook.") || host === "fb.com") return "facebook";
  if (host.includes("bing.") || host.includes("duckduckgo.")) return "organic";
  return null;
}

function channelFromSource(source: string): SourceChannel | null {
  const value = source.toLowerCase();
  if (value.includes("google") || value.includes("adwords")) return "google";
  if (value.includes("instagram") || value === "ig") return "instagram";
  if (value.includes("facebook") || value === "fb" || value === "meta") {
    return "facebook";
  }
  if (value.includes("youtube") || value === "yt") return "youtube";
  return null;
}

type AttributionInput = {
  utmSource?: string | string[] | null;
  utmMedium?: string | string[] | null;
  utmCampaign?: string | string[] | null;
  utmTerm?: string | string[] | null;
  utmContent?: string | string[] | null;
  gclid?: string | string[] | null;
  fbclid?: string | string[] | null;
  referrer?: string | null;
};

/**
 * Works out the channel from what the browser told us.
 *
 * A click ID is the strongest signal — Google and Meta add them to paid clicks
 * — then an explicit utm_source, then where the visitor came from. When nothing
 * says otherwise the answer is "direct", never a guess.
 */
export function inferSourceChannel(input: AttributionInput): SourceChannel {
  if (text(input.gclid)) return "google";
  if (text(input.fbclid)) return "facebook";

  const source = text(input.utmSource);
  if (source) {
    const fromSource = channelFromSource(source);
    if (fromSource) return fromSource;
    return "other"; // a campaign we don't recognise is still not "direct"
  }

  const host = hostOf(input.referrer ?? null);
  if (host) return channelFromHost(host) ?? "referral";

  return "direct";
}

/** Everything worth storing about where this enquiry came from. */
export function readAttribution(input: AttributionInput): Attribution {
  return {
    utmSource: text(input.utmSource),
    utmMedium: text(input.utmMedium),
    utmCampaign: text(input.utmCampaign),
    utmTerm: text(input.utmTerm),
    utmContent: text(input.utmContent),
    gclid: text(input.gclid),
    fbclid: text(input.fbclid),
    referrer: text(input.referrer),
    sourceChannel: inferSourceChannel(input),
  };
}

/** Reads the same values out of a URL's query string. */
export function attributionFromSearchParams(
  params: Record<string, string | string[] | undefined>,
  referrer: string | null,
): Attribution {
  return readAttribution({
    utmSource: params.utm_source,
    utmMedium: params.utm_medium,
    utmCampaign: params.utm_campaign,
    utmTerm: params.utm_term,
    utmContent: params.utm_content,
    gclid: params.gclid,
    fbclid: params.fbclid,
    referrer,
  });
}
