import writeXlsxFile from "write-excel-file/node";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { listLeadsForExport } from "@/lib/leads/admin-leads";
import {
  EXPORT_HEADINGS,
  exportFileName,
  exportRow,
} from "@/lib/leads/lead-export";
import { MAX_QUERY_LENGTH } from "@/lib/leads/lead-search";
import { isLeadStatus } from "@/lib/leads/lead-status";

/**
 * Downloads the leads the admin is looking at as an Excel file (ADM-04).
 *
 * Admin only — partners hold "leads.read" for their own leads but never
 * export (PRT-09) — and checked here on every request, because a link can be
 * shared. The same q / status / assignee filters as the inbox apply, so
 * "export what I see" does what it says.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "leads.import")) {
    return new Response("You can't export leads.", { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH);
  const statusParam = params.get("status");
  const assigneeParam = params.get("assignee");

  const leads = await listLeadsForExport({
    q,
    status: isLeadStatus(statusParam) ? statusParam : null,
    assignee:
      assigneeParam === "unassigned"
        ? "unassigned"
        : assigneeParam && UUID.test(assigneeParam)
          ? assigneeParam
          : null,
    page: 1,
  });

  const buffer = await writeXlsxFile([
    {
      sheet: "Leads",
      data: [
        EXPORT_HEADINGS.map((heading) => ({
          value: heading,
          fontWeight: "bold" as const,
        })),
        ...leads.map((lead) =>
          exportRow(lead).map((value) => (value === "" ? null : { value })),
        ),
      ],
    },
  ]).toBuffer();

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${exportFileName(new Date())}"`,
      // Personal data: never kept by a browser or proxy cache.
      "Cache-Control": "no-store",
    },
  });
}
