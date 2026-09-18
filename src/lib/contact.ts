/**
 * Phone links for the header, footer and mobile sticky bar (GLB-01, GLB-02).
 *
 * Numbers are typed by the client in the admin panel, so they arrive in any
 * shape: "9876543210", "+91 98765-43210", "091 98765 43210". Everything here
 * is pure, so it is unit-tested and safe to use on the server or the client.
 */

/** Indian mobile numbers are 10 digits; the country code is 91. */
const INDIA_CODE = "91";
const NATIONAL_DIGITS = 10;

/**
 * Digits only, with the country code, or null when the number can't be dialled.
 * Callers hide the button when this returns null, so a half-filled setting
 * never renders a broken tel: link.
 */
export function normalisePhone(
  phone: string | null | undefined,
): string | null {
  if (!phone) return null;

  let digits = phone.replace(/\D/g, "");
  // A leading "0" (STD prefix) is not dialled internationally.
  while (digits.startsWith("0")) digits = digits.slice(1);

  if (digits.length === NATIONAL_DIGITS) digits = INDIA_CODE + digits;
  // The shortest international numbers are 8 digits; E.164 allows at most 15.
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** "tel:+919876543210" — or null, when there is nothing to dial. */
export function telHref(phone: string | null | undefined): string | null {
  const digits = normalisePhone(phone);
  return digits ? `tel:+${digits}` : null;
}

/**
 * Click-to-chat link (Phase 1 uses wa.me; the WhatsApp API arrives in Phase 2).
 * An optional first message can be pre-filled for the visitor.
 */
export function whatsAppHref(
  phone: string | null | undefined,
  message?: string,
): string | null {
  const digits = normalisePhone(phone);
  if (!digits) return null;

  const text = message?.trim();
  return text
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${digits}`;
}

/**
 * How the number is shown to visitors: "+91 98765 43210".
 * Indian mobiles are grouped 5 + 5; other numbers keep their digits together.
 */
export function formatPhone(phone: string | null | undefined): string | null {
  const digits = normalisePhone(phone);
  if (!digits) return null;

  const isIndianMobile =
    digits.startsWith(INDIA_CODE) &&
    digits.length === INDIA_CODE.length + NATIONAL_DIGITS;

  if (isIndianMobile) {
    const national = digits.slice(INDIA_CODE.length);
    return `+${INDIA_CODE} ${national.slice(0, 5)} ${national.slice(5)}`;
  }
  return `+${digits}`;
}

/**
 * Strict check for the lead form: an Indian mobile number, normalised to
 * "91XXXXXXXXXX", or null. Indian mobile numbers are ten digits starting 6–9,
 * so a landline or a mistyped number is rejected at the door rather than
 * becoming a lead nobody can call.
 */
export function normaliseIndianMobile(
  phone: string | null | undefined,
): string | null {
  const digits = normalisePhone(phone);
  return digits && /^91[6-9][0-9]{9}$/.test(digits) ? digits : null;
}

/**
 * How a partner sees a number on a lead the client gave them: enough to
 * recognise it, not enough to copy it into a phone book (PRT-16).
 *   919876543210 → "+91 98••• ••210"
 * Dialling goes through the Call button, which records the tap.
 */
export function maskPhone(phone: string | null | undefined): string | null {
  const digits = normalisePhone(phone);
  if (!digits) return null;

  const isIndianMobile =
    digits.startsWith(INDIA_CODE) &&
    digits.length === INDIA_CODE.length + NATIONAL_DIGITS;

  if (isIndianMobile) {
    const national = digits.slice(INDIA_CODE.length);
    return `+${INDIA_CODE} ${national.slice(0, 2)}••• ••${national.slice(7)}`;
  }
  return `+${digits.slice(0, 2)}${"•".repeat(Math.max(0, digits.length - 5))}${digits.slice(-3)}`;
}
