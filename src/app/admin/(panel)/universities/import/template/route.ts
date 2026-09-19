import { readFile } from "node:fs/promises";
import path from "node:path";

import { requireContentEditor } from "@/lib/auth/require-content-editor";

/**
 * The University Data Template, for the team to fill in. Staff only: it
 * carries the starter universities the team is still verifying.
 * next.config.ts includes the file in the deployed build.
 */
const TEMPLATE =
  "docs/templates/College_Suggester_University_Data_Template.xlsx";

export async function GET() {
  if (!(await requireContentEditor())) {
    return new Response("Not found", { status: 404 });
  }

  const data = await readFile(path.join(process.cwd(), TEMPLATE));
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="College_Suggester_University_Data_Template.xlsx"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
