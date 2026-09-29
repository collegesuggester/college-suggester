import "server-only";

import { headers } from "next/headers";

/**
 * This request's Content-Security-Policy nonce (set by src/proxy.ts), for a
 * <Script> that loads an outside script. Undefined outside a page request.
 */
export async function getNonce(): Promise<string | undefined> {
  return (await headers()).get("x-nonce") ?? undefined;
}
