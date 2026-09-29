/**
 * The visitor's address, as far as Cloudflare and the proxy report it:
 * Cloudflare's header first, then the first hop of X-Forwarded-For (nginx).
 * "unknown" when neither is there, e.g. in local development.
 */
export function clientIp(requestHeaders: Headers): string {
  return (
    requestHeaders.get("cf-connecting-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}
