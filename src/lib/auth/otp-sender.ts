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
 * - "firebase": the live choice. Google makes, sends and checks the code from
 *   the student's browser; this server never sees the code, only Google's
 *   signed proof (src/lib/students/firebase-actions.ts). So there is no sender
 *   here for it, and our own code actions stay switched off.
 * - "log": prints the code in the server's log — for a developer's machine
 *   and the browser tests only (OTP_LOG_FILE also writes it to a file the
 *   tests read). NEVER on a live server: anyone with the logs could sign in.
 * - unset: no sender, so student sign-in says it isn't available yet.
 *
 * Later, the client's own DLT sender (MSG91) plugs in here as another sender.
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
      // The browser tests' file, never part of the build.
      const target = path.resolve(
        /* turbopackIgnore: true */ process.cwd(),
        file,
      );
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
