import { timingSafeEqual } from "node:crypto";

import { runDailyDigest } from "@/lib/reminders/digest";

/**
 * Sends the morning reminders (lib/reminders/digest.ts). Called by the
 * server's own timer (deploy/systemd/college-suggester-digest.*), never by
 * a browser: it needs CRON_SECRET, and answers 404 to anyone without it,
 * and 503 when no secret is set up.
 */
function authorised(header: string | null, secret: string): boolean {
  const given = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (secret.length < 32) {
    return new Response("Not set up.", { status: 503 });
  }
  if (!authorised(request.headers.get("authorization"), secret)) {
    return new Response("Not found", { status: 404 });
  }
  const result = await runDailyDigest();
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
