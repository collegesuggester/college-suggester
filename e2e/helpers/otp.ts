import { readFile } from "node:fs/promises";
import path from "node:path";

import { expect } from "@playwright/test";

import { E2E_OTP_FILE } from "../../src/lib/db/e2e-database";

/**
 * The sign-in code the server just "sent" to a number. The browser tests run
 * the "log" sender (playwright.config.ts), which appends each code to a file
 * instead of texting it; this reads the newest one for the number.
 *
 * `mobile` is the 10 digits the student typed; the file holds 91 + those.
 */
export async function latestOtpFor(mobile: string): Promise<string> {
  const file = path.join(process.cwd(), E2E_OTP_FILE);
  let code = "";
  await expect
    .poll(
      async () => {
        const text = await readFile(file, "utf8").catch(() => "");
        const mine = text
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line) as { phone: string; code: string })
          .filter((entry) => entry.phone === `91${mobile}`);
        code = mine.at(-1)?.code ?? "";
        return code;
      },
      { message: `a sign-in code for ${mobile}` },
    )
    .toMatch(/^\d{6}$/);
  return code;
}
