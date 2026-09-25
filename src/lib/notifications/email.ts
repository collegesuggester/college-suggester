import "server-only";

/**
 * Sending one email (password resets). The same rule as lead alerts: with no
 * provider set up yet the message is written to the server log, and a failure
 * to send never throws, because the caller has already done its job and must
 * not reveal, through an error, whether an address exists.
 *
 * Provider: Resend, through RESEND_API_KEY and MAIL_FROM (falling back to
 * LEAD_ALERT_FROM). Switching provider later is this one file.
 */
export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.MAIL_FROM ?? process.env.LEAD_ALERT_FROM;

    if (!apiKey || !from) {
      console.info(
        `[email — provider not configured]\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}`,
      );
      return;
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error(
        `Email "${message.subject}" was not accepted (${response.status}).`,
      );
    }
  } catch (error) {
    console.error(`Email "${message.subject}" could not be sent.`, error);
  }
}
