"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Cloudflare Turnstile, the bot check on the public forms. Placed inside a
 * <form>: Cloudflare adds a hidden "cf-turnstile-response" field with the
 * token, which the server checks (src/lib/security/turnstile.ts).
 *
 * A token works once, so the widget is reset whenever `resetKey` changes —
 * pass the form's result, so a second try after an error gets a new token.
 * The script carries the page's nonce, which the Content-Security-Policy
 * requires (src/lib/security/csp.ts).
 */
export function TurnstileWidget({
  siteKey,
  nonce,
  resetKey,
  className,
}: {
  siteKey: string;
  nonce?: string;
  resetKey?: unknown;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const api = window.turnstile;
    if (!loaded || !api || !box.current) return;
    widgetId.current = api.render(box.current, {
      sitekey: siteKey,
      appearance: "interaction-only",
    });
    return () => {
      if (widgetId.current) api.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [loaded, siteKey]);

  useEffect(() => {
    if (resetKey !== undefined && widgetId.current) {
      window.turnstile?.reset(widgetId.current);
    }
  }, [resetKey]);

  return (
    <>
      <Script
        src={SCRIPT}
        strategy="afterInteractive"
        nonce={nonce}
        onReady={() => setLoaded(true)}
      />
      <div ref={box} className={className} />
    </>
  );
}
