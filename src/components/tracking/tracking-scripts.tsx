import Script from "next/script";

import { getTracking } from "@/lib/content/site-settings";
import { getNonce } from "@/lib/security/nonce";

/**
 * Google Tag Manager, Google Analytics 4, Google Ads and Meta Pixel, loaded
 * only for the IDs the client has entered (TRK-01). With nothing entered the
 * page loads no third-party script at all.
 *
 * The IDs are checked against strict patterns when saved and again when read
 * (settings-forms.ts), so they can be placed inside the script text safely:
 * they can only ever be letters, digits, "-" and "_".
 *
 * Each script carries the page's nonce, so the Content-Security-Policy lets
 * it (and what it loads) run (src/lib/security/csp.ts).
 */
export async function TrackingScripts() {
  const [{ gtmId, ga4Id, pixelId, adsId }, nonce] = await Promise.all([
    getTracking(),
    getNonce(),
  ]);

  // gtag.js serves Analytics and Ads; Tag Manager, when set, does its own.
  const gtagIds = [ga4Id, adsId].filter((id): id is string => id !== null);

  return (
    <>
      {gtmId && (
        <Script id="gtm" strategy="afterInteractive" nonce={nonce}>
          {`window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=document.getElementsByTagName('script')[0],j=document.createElement('script');j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id=${gtmId}';f.parentNode.insertBefore(j,f);`}
        </Script>
      )}

      {gtagIds.length > 0 && (
        <>
          <Script
            id="gtag-src"
            src={`https://www.googletagmanager.com/gtag/js?id=${gtagIds[0]}`}
            strategy="afterInteractive"
            nonce={nonce}
          />
          <Script id="gtag-init" strategy="afterInteractive" nonce={nonce}>
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());${gtagIds.map((id) => `gtag('config','${id}');`).join("")}`}
          </Script>
        </>
      )}

      {pixelId && (
        <Script id="meta-pixel" strategy="afterInteractive" nonce={nonce}>
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}

/** Tag Manager's fallback for visitors without JavaScript; goes just inside <body>. */
export async function TrackingNoscript() {
  const { gtmId } = await getTracking();
  if (!gtmId) return null;
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
