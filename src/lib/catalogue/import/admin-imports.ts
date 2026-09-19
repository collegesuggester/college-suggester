import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

import type { ImportIssue, ImportSummary } from "./plan";

export type ImportRecord = {
  id: string;
  fileName: string;
  status: "previewed" | "applied" | "discarded";
  summary: ImportSummary;
  issues: ImportIssue[];
  createdBy: string;
  createdAt: Date;
  appliedAt: Date | null;
};

const select = {
  id: true,
  fileName: true,
  status: true,
  summary: true,
  issues: true,
  createdAt: true,
  appliedAt: true,
  createdBy: { select: { name: true } },
} as const;

function toRecord(row: {
  id: string;
  fileName: string;
  status: ImportRecord["status"];
  summary: unknown;
  issues: unknown;
  createdAt: Date;
  appliedAt: Date | null;
  createdBy: { name: string };
}): ImportRecord {
  return {
    id: row.id,
    fileName: row.fileName,
    status: row.status,
    summary: row.summary as ImportSummary,
    issues: row.issues as ImportIssue[],
    createdBy: row.createdBy.name,
    createdAt: row.createdAt,
    appliedAt: row.appliedAt,
  };
}

/** The latest imports, newest first: who brought what in, and when. */
export const listImports = cache(async (): Promise<ImportRecord[]> => {
  const rows = await db.catalogueImport.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    select,
  });
  return rows.map(toRecord);
});

export const getImport = cache(
  async (id: string): Promise<ImportRecord | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const row = await db.catalogueImport.findUnique({ where: { id }, select });
    return row ? toRecord(row) : null;
  },
);
