import "server-only";

import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

import { maskPhone } from "@/lib/contact";

/**
 * Who delivers a student's sign-in code (DASH-01). One module, so the way
 * codes travel can change without touching the sign-in itself: the plan is
 * Firebase Phone Auth first, then the client's own DLT sender + MSG91 when
 * volume grows (docs/02 §7).
 *
 * OTP_SENDER chooses:
 * - "log": prints the code in the server's log — for a developer's machine
 *   and the browser tests only (OTP_LOG_FILE also writes it to a file the
 *   tests read). NEVER on a live server: anyone with the logs could sign in.
 * - unset: no sender, so student sign-in says it isn't available yet.
 *
 * Firebase is added when the client's Firebase project exists; its code
 * travels from Google's servers straight to the phone, so it plugs in here
 * as a different sender.
 */

export type OtpSender = {
  name: string;
  send(phone: string, code: string): Promise<void>;
};

const logSender: OtpSender = {
  name: "log",
  async send(phone, code) {
    console.info(`[otp] sign-in code for ${maskPhone(phone)}: ${code}`);
    const file = process.env.OTP_LOG_FILE;
    if (file) {
      const target = path.resolve(process.cwd(), file);
      await mkdir(path.dirname(target), { recursive: true });
      await appendFile(
        target,
        `${JSON.stringify({ phone, code, at: new Date().toISOString() })}\n`,
      );
    }
  },
};

/** The configured sender, or null when student sign-in is switched off. */
export function getOtpSender(): OtpSender | null {
  switch (process.env.OTP_SENDER) {
    case "log":
      return logSender;
    default:
      return null;
  }
}
