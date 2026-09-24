import { readFile } from "node:fs/promises";
import path from "node:path";

import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";

/**
 * The Lead Import Template (LEAD-08a), for the admin to fill in from any
 * source. Admin only. next.config.ts includes the file in the deployed build.
 */
const TEMPLATE = "docs/templates/College_Suggester_Lead_Import_Template.xlsx";

export async function GET() {
  const user = await getSignedInUser();
  if (!user || !can(user.role, "leads.import")) {
    return new Response("Not found", { status: 404 });
  }

  const data = await readFile(path.join(process.cwd(), TEMPLATE));
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="College_Suggester_Lead_Import_Template.xlsx"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
