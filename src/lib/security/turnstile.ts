import "server-only";

/**
 * Cloudflare Turnstile, the invisible bot check on public forms.
 *
 * Kept behind one function so the form doesn't care whether it is switched on.
 * Until the client's Cloudflare account exists, no keys are configured and the
 * check is skipped — the rate limiter and validation still apply. Configuring
 * `TURNSTILE_SECRET_KEY` switches it on with no code change.
 */

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstile(
  token: string | null,
  ip: string | null,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // not configured yet

  if (!token) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body,
      // A slow bot check must not hold a student's form hostage.
      signal: AbortSignal.timeout(5_000),
    });
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    // Cloudflare being unreachable is our problem, not the student's: let the
    // enquiry through rather than losing it. Validation and the rate limit hold.
    console.error("Turnstile verification failed to reach Cloudflare.");
    return true;
  }
}
