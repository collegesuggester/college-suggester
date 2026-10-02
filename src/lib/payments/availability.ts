import "server-only";

import { features } from "@/config/features";
import { studentLoginAvailable } from "@/lib/students/availability";

import { getPaymentGateway } from "./gateway";

/**
 * Whether plans can be bought online right now: the feature is on, a payment
 * gateway is configured, and students can sign in (PAY-01 needs the OTP
 * sign-in). Until then every plan button leads to the enquiry form, so a live
 * server never offers a checkout that can't take the money.
 */
export function checkoutAvailable(): boolean {
  return (
    features.payments && getPaymentGateway() !== null && studentLoginAvailable()
  );
}
