/**
 * The site's Content-Security-Policy and other security headers.
 *
 * Scripts: only this app's own, each carrying a fresh per-request nonce, plus
 * whatever those trusted scripts load themselves ('strict-dynamic'), which is
 * how Google Tag Manager, gtag.js, the Meta Pixel and Cloudflare Turnstile run
 * without listing every file they fetch. An injected <script> (from a bug in
 * some page's HTML) has no nonce and never runs.
 *
 * The other directives list the few outside services the site talks to. Pure,
 * so the policy is unit-tested; src/proxy.ts sends it, next.config.ts sends
 * the fixed headers.
 */

/** Where the analytics, ads and bot-check tags send data and load frames. */
const TRACKING_CONNECT = [
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.googletagmanager.com",
  "https://*.g.doubleclick.net",
  "https://www.google.com",
  "https://www.facebook.com",
  "https://connect.facebook.net",
];
const TURNSTILE = "https://challenges.cloudflare.com";
/**
 * Razorpay's checkout (PAY-02): its script (loaded by our own nonce'd code)
 * opens a payment window in a frame from these hosts and reports to them.
 */
const RAZORPAY_FRAMES = [
  "https://api.razorpay.com",
  "https://checkout.razorpay.com",
];
const RAZORPAY_CONNECT = [
  "https://api.razorpay.com",
  "https://lumberjack.razorpay.com",
];
/**
 * Student sign-in through Firebase (DASH-01): its code (ours, loaded with the
 * page's nonce) asks Google's sign-in service to send the SMS and trades the
 * typed code for a proof; Google's invisible reCAPTCHA runs in a frame. Its
 * scripts come in through 'strict-dynamic', so no host is added to script-src.
 */
const FIREBASE_CONNECT = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
];
const FIREBASE_FRAMES = [
  "https://www.google.com/recaptcha/",
  "https://recaptcha.google.com/recaptcha/",
  "https://*.firebaseapp.com",
];

export function buildCsp({
  nonce,
  isDev,
}: {
  nonce: string;
  isDev: boolean;
}): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'unsafe-eval' only in development: React uses eval there to show where
    // server errors came from. Never in production.
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // Inline style attributes (React style={...}, Turnstile, tag managers)
    // can't carry a nonce; styles can't run code, so this is the usual choice.
    "style-src": ["'self'", "'unsafe-inline'"],
    // Tracking pixels are images from many Google and Meta hosts.
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...TRACKING_CONNECT,
      TURNSTILE,
      ...RAZORPAY_CONNECT,
      ...FIREBASE_CONNECT,
    ],
    "frame-src": [
      TURNSTILE,
      ...RAZORPAY_FRAMES,
      ...FIREBASE_FRAMES,
      "https://www.googletagmanager.com",
      "https://td.doubleclick.net",
      "https://www.facebook.com",
    ],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    // Nobody may put the site inside their own page (clickjacking).
    "frame-ancestors": ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/** A fresh, unguessable nonce for one request (128 random bits, base64). */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/**
 * Headers every response gets, including images and build files. HTTPS-only
 * rules (Strict-Transport-Security) are set by Nginx, which terminates TLS.
 */
export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // Not "payment": Razorpay's checkout uses it.
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];
