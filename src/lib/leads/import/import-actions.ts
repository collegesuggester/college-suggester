"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import readXlsxFile from "read-excel-file/node";

import { can } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit/audit";
import { db } from "@/lib/db";

import { MANUAL_SOURCES } from "../manual-lead-schema";
import { LEAD_FIELDS } from "./columns";
import { parseCsv } from "./csv";
import { googleSheetCsvUrl } from "./google-sheet";
import {
  applyImport,
  loadImport,
  MAX_IMPORT_ROWS,
  startingMapping,
} from "./import-db";

/**
 * Importing outside leads (LEAD-08): Instagram and Facebook ads, ad vendors,
 * any other sheet. Two steps, as a person would want them: the upload reads
 * and checks the whole sheet and saves nothing; Confirm applies exactly that,
 * all of it or none of it.
 *
 * Admin only ("leads.import"), and the admin must confirm the students agreed
 * to be contacted (DPDP) before anything is read.
 */

export type LeadImportState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "applied"; message: string };

// Matches the server-action body limit in next.config.ts (6 MB) with room for the form.
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const NOT_ALLOWED: LeadImportState = {
  status: "error",
  message: "You can't import leads.",
};

async function admin() {
  const user = await getSignedInUser();
  return user && can(user.role, "leads.import") ? user : null;
}

/** A cell as the text a person sees: dates as 2026-09-22, no ".0" on numbers. */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ""
      : value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    // A long whole number (a mobile) must not turn into 9.87E9.
    return Number.isInteger(value) ? value.toFixed(0) : String(value);
  }
  return String(value).trim();
}

function fromTable(table: unknown[][]): {
  headers: string[];
  rows: string[][];
} {
  const cleaned = table
    .map((row) => row.map(cellText))
    .filter((row) => row.some((cell) => cell !== ""));
  const [headers = [], ...rest] = cleaned;
  const rows = rest.filter(
    // The template's own example row is never imported.
    (row) => !row.some((cell) => /\(EXAMPLE ROW\)/i.test(cell)),
  );
  return { headers, rows };
}

async function readGoogleSheet(link: string) {
  const address = googleSheetCsvUrl(link);
  if (!address) {
    return {
      error:
        "That isn't a Google Sheets link. Paste the sheet's address, like https://docs.google.com/spreadsheets/d/…",
    };
  }
  let response: Response;
  try {
    response = await fetch(address, {
      signal: AbortSignal.timeout(20_000),
      redirect: "follow",
    });
  } catch {
    return { error: "Google Sheets didn't answer. Try again in a moment." };
  }
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.includes("csv")) {
    return {
      error:
        "The sheet couldn't be read. Share it as “Anyone with the link can view”, then try again.",
    };
  }
  const text = await response.text();
  if (text.length > MAX_FILE_BYTES) {
    return { error: "That sheet is larger than 5 MB. Split it up." };
  }
  return { name: "Google Sheet", table: parseCsv(text) as unknown[][] };
}

export async function previewLeadImport(
  _previous: LeadImportState,
  formData: FormData,
): Promise<LeadImportState> {
  const user = await admin();
  if (!user) return NOT_ALLOWED;

  if (formData.get("consent") !== "on") {
    return {
      status: "error",
      message: "Confirm that these students agreed to be contacted.",
    };
  }

  const source = String(formData.get("defaultSource") ?? "");
  if (!MANUAL_SOURCES.some((option) => option.value === source)) {
    return {
      status: "error",
      message: "Choose where these leads came from.",
    };
  }
  const campaign = String(formData.get("campaign") ?? "")
    .trim()
    .slice(0, 100);

  const partnerIds = [
    ...new Set(
      formData
        .getAll("partnerIds")
        .filter((id): id is string => typeof id === "string" && id !== ""),
    ),
  ];
  if (partnerIds.length > 0) {
    const active = await db.user.count({
      where: { id: { in: partnerIds }, role: "partner", status: "active" },
    });
    if (active !== partnerIds.length) {
      return {
        status: "error",
        message: "Choose active partners from the list.",
      };
    }
  }

  const file = formData.get("file");
  const link = String(formData.get("sheetUrl") ?? "").trim();

  let name: string;
  let table: unknown[][];

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) {
      return {
        status: "error",
        message: "That file is larger than 5 MB. Split it into smaller sheets.",
      };
    }
    name = file.name.slice(0, 200);
    try {
      if (/\.csv$/i.test(file.name)) {
        table = parseCsv(
          new TextDecoder("utf-8").decode(await file.arrayBuffer()),
        );
      } else if (/\.xlsx$/i.test(file.name)) {
        const workbook = await readXlsxFile(
          Buffer.from(await file.arrayBuffer()),
        );
        // The template's "Leads" sheet; otherwise the first sheet.
        const sheet =
          workbook.find((item) => item.sheet.toLowerCase() === "leads") ??
          workbook[0];
        table = sheet?.data ?? [];
      } else {
        return {
          status: "error",
          message: "Upload an Excel (.xlsx) or CSV (.csv) file.",
        };
      }
    } catch {
      return {
        status: "error",
        message:
          "That file couldn't be read. Open it, save it as .xlsx or .csv, and try again.",
      };
    }
  } else if (link) {
    const sheet = await readGoogleSheet(link);
    if ("error" in sheet)
      return { status: "error", message: sheet.error ?? "" };
    name = sheet.name;
    table = sheet.table;
  } else {
    return {
      status: "error",
      message: "Choose a file, or paste a Google Sheets link.",
    };
  }

  const { headers, rows } = fromTable(table);
  if (headers.length === 0 || rows.length === 0) {
    return {
      status: "error",
      message:
        "That sheet has no leads in it. The first row must be the column names.",
    };
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    return {
      status: "error",
      message: `That sheet has ${rows.length} rows. Import at most ${MAX_IMPORT_ROWS} at a time.`,
    };
  }

  const saved = await db.leadImport.create({
    data: {
      fileName: name,
      headers,
      rows,
      mapping: startingMapping(headers),
      options: {
        defaultSource: source,
        campaign: campaign || null,
        partnerIds,
      },
      summary: {},
      createdById: user.id,
    },
    select: { id: true },
  });
  await audit({
    action: "lead_import.upload",
    entityType: "lead_import",
    entityId: saved.id,
    entityLabel: name,
    summary: `Uploaded ${name} (${rows.length} rows) for a lead import preview. No leads saved yet.`,
  });

  revalidatePath("/admin/leads/import");
  redirect(`/admin/leads/import/${saved.id}` as Route);
}

/** Re-matches the columns and changes the defaults; still saves no leads. */
export async function updateLeadImport(
  _previous: LeadImportState,
  formData: FormData,
): Promise<LeadImportState> {
  if (!(await admin())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const item = await loadImport(id);
  if (!item || item.status !== "previewed") {
    return {
      status: "error",
      message: "That import can no longer be changed.",
    };
  }

  // A column serves one field: the first field to claim it keeps it.
  const mapping: Record<string, number | null> = {};
  const used = new Set<number>();
  for (const field of LEAD_FIELDS) {
    const raw = String(formData.get(`map_${field}`) ?? "");
    const index = raw === "" ? null : Number(raw);
    if (
      index !== null &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < item.headers.length &&
      !used.has(index)
    ) {
      mapping[field] = index;
      used.add(index);
    } else {
      mapping[field] = null;
    }
  }

  const source = String(formData.get("defaultSource") ?? "");
  const partnerIds = [
    ...new Set(
      formData
        .getAll("partnerIds")
        .filter(
          (value): value is string => typeof value === "string" && value !== "",
        ),
    ),
  ];
  if (partnerIds.length > 0) {
    const active = await db.user.count({
      where: { id: { in: partnerIds }, role: "partner", status: "active" },
    });
    if (active !== partnerIds.length) {
      return {
        status: "error",
        message: "Choose active partners from the list.",
      };
    }
  }

  await db.leadImport.update({
    where: { id },
    data: {
      mapping,
      options: {
        defaultSource: MANUAL_SOURCES.some((option) => option.value === source)
          ? source
          : item.options.defaultSource,
        campaign:
          String(formData.get("campaign") ?? "")
            .trim()
            .slice(0, 100) || null,
        partnerIds,
      },
    },
  });

  revalidatePath(`/admin/leads/import/${id}`);
  return { status: "idle" };
}

export async function applyLeadImport(
  _previous: LeadImportState,
  formData: FormData,
): Promise<LeadImportState> {
  const user = await admin();
  if (!user) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  let result;
  try {
    result = await applyImport(id, user.id);
  } catch {
    // The transaction rolled back: nothing from the sheet was saved.
    return {
      status: "error",
      message:
        "The import stopped and nothing was saved. Please try again; if it keeps failing, split the sheet.",
    };
  }
  if (!result.ok) return { status: "error", message: result.reason };

  revalidatePath("/admin");
  revalidatePath("/admin/leads/import");
  revalidatePath(`/admin/leads/import/${id}`);
  const s = result.summary;
  await audit({
    action: "lead_import.apply",
    entityType: "lead_import",
    entityId: id,
    entityLabel: (await loadImport(id))?.fileName ?? null,
    summary: `Imported leads: ${s.created} new, ${s.keptExisting} already in the CRM, ${s.invalid} invalid, ${s.repeated} repeated.`,
    changes: { ...s },
  });
  return {
    status: "applied",
    message: `Imported: ${s.created} new ${s.created === 1 ? "lead" : "leads"}, ${s.keptExisting} already in the CRM (${s.keptWithPartner} kept with their partner), ${s.invalid} skipped as invalid, ${s.repeated} repeated in the sheet.`,
  };
}

export async function discardLeadImport(
  _previous: LeadImportState,
  formData: FormData,
): Promise<LeadImportState> {
  if (!(await admin())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const { count } = await db.leadImport.updateMany({
    where: { id, status: "previewed" },
    data: { status: "discarded" },
  });
  if (count > 0) {
    await audit({
      action: "lead_import.discard",
      entityType: "lead_import",
      entityId: id,
      entityLabel: (await loadImport(id))?.fileName ?? null,
      summary: "Discarded a lead import preview. Nothing was saved.",
    });
  }
  revalidatePath("/admin/leads/import");
  redirect("/admin/leads/import");
}
