import "server-only";

import { db } from "@/lib/db";

/** The import history, newest first (LEAD-08). */
export type LeadImportListItem = {
  id: string;
  fileName: string;
  status: "previewed" | "applied" | "discarded";
  createdAt: Date;
  createdBy: string;
  rowCount: number;
  created: number;
  keptExisting: number;
  keptWithPartner: number;
  invalid: number;
};

function count(summary: unknown, key: string): number {
  const value =
    summary && typeof summary === "object"
      ? (summary as Record<string, unknown>)[key]
      : 0;
  return typeof value === "number" ? value : 0;
}

export async function listLeadImports(): Promise<LeadImportListItem[]> {
  const rows = await db.leadImport.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true,
      fileName: true,
      status: true,
      createdAt: true,
      rows: true,
      summary: true,
      createdBy: { select: { name: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    fileName: row.fileName,
    status: row.status,
    createdAt: row.createdAt,
    createdBy: row.createdBy.name,
    rowCount: Array.isArray(row.rows) ? row.rows.length : 0,
    created: count(row.summary, "created"),
    keptExisting: count(row.summary, "keptExisting"),
    keptWithPartner: count(row.summary, "keptWithPartner"),
    invalid: count(row.summary, "invalid"),
  }));
}
