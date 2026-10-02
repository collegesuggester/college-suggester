/**
 * Parts of the site that are built but not open to visitors yet.
 *
 * A flag is switched on by the step that finishes the feature, so navigation
 * never shows a link to a page that doesn't exist. The student flag is in the
 * plan itself: Phase 1 launches the Login chooser with Partner only, and
 * Student is enabled in Phase 2 (docs/02 §3 item 7, DASH-01, PRT-06).
 */
export const features = {
  /** Join as Partner, partner login and the Partner Panel (PRT-01…16). */
  partnerPortal: true,
  /** Student mobile-OTP sign-up and dashboard (DASH-01…03) — Phase 2. */
  studentPortal: true,
  /** Buying a plan online (PAY-01…05) — Phase 2. Also needs a payment gateway. */
  payments: true,
} as const;
