import "server-only";

import { db } from "@/lib/db";

import { notifyPartnersAssigned } from "@/lib/notifications/assignment-alert";

import { adminConsentTextId, saveLead } from "../save-lead";
import { MANUAL_SOURCES, type ManualSource } from "../manual-lead-schema";
import {
  type ColumnMapping,
  detectMapping,
  missingRequired,
  readMapping,
  unmatchedColumns,
} from "./columns";
import { type PlannedRow, planLeadImport } from "./plan";

/**
 * Reading and applying a stored lead import (LEAD-05, LEAD-08).
 *
 * The preview and the apply both work from the same stored rows and settings,
 * so what the admin confirmed is what is saved. Apply is one transaction: all
 * of the sheet, or none of it.
 */

/** The most rows one import holds: past this, split the sheet. */
export const MAX_IMPORT_ROWS = 2000;

export type ImportOptions = {
  defaultSource: ManualSource;
  campaign: string | null;
  /** Empty = leave the new leads unassigned; one = all to them; several = shared in turn. */
  partnerIds: string[];
};

const SOURCE_VALUES = new Set<string>(MANUAL_SOURCES.map((s) => s.value));

/** Options read back from stored JSON: anything unusable falls back safely. */
export function readOptions(value: unknown): ImportOptions {
  const source =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    defaultSource:
      typeof source.defaultSource === "string" &&
      SOURCE_VALUES.has(source.defaultSource)
        ? (source.defaultSource as ManualSource)
        : "other",
    campaign:
      typeof source.campaign === "string" && source.campaign.trim() !== ""
        ? source.campaign.trim().slice(0, 100)
        : null,
    partnerIds: Array.isArray(source.partnerIds)
      ? source.partnerIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

function readTable(value: unknown): string[][] {
  return Array.isArray(value)
    ? value.map((row) =>
        Array.isArray(row) ? row.map((cell) => String(cell ?? "")) : [],
      )
    : [];
}

export type StoredImport = {
  id: string;
  fileName: string;
  status: "previewed" | "applied" | "discarded";
  headers: string[];
  rows: string[][];
  mapping: ColumnMapping;
  options: ImportOptions;
  summary: Record<string, unknown>;
  createdBy: string;
  createdAt: Date;
  appliedAt: Date | null;
};

export async function loadImport(id: string): Promise<StoredImport | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const row = await db.leadImport.findUnique({
    where: { id },
    include: { createdBy: { select: { name: true } } },
  });
  if (!row) return null;
  const headers = readTable([row.headers])[0] ?? [];
  return {
    id: row.id,
    fileName: row.fileName,
    status: row.status,
    headers,
    rows: readTable(row.rows),
    mapping: readMapping(row.mapping, headers.length),
    options: readOptions(row.options),
    summary:
      row.summary && typeof row.summary === "object"
        ? (row.summary as Record<string, unknown>)
        : {},
    createdBy: row.createdBy.name,
    createdAt: row.createdAt,
    appliedAt: row.appliedAt,
  };
}

export type PreviewCounts = {
  total: number;
  /** Would become new leads. */
  fresh: number;
  /** Already in the CRM: kept where they are. */
  existing: number;
  /** ...of which a partner already has (they keep them). */
  existingWithPartner: number;
  invalid: number;
  repeated: number;
};

export type ImportPreview = {
  planned: PlannedRow[];
  counts: PreviewCounts;
  missing: string[];
  unmatched: { index: number; heading: string }[];
  /** Numbers already in the CRM, for the preview to name. */
  existingByPhone: Map<string, { code: string; partnerName: string | null }>;
};

export async function buildPreview(item: StoredImport): Promise<ImportPreview> {
  const planned = planLeadImport({
    rows: item.rows,
    mapping: item.mapping,
    defaults: {
      source: item.options.defaultSource,
      campaign: item.options.campaign,
    },
  });

  const phones = planned.flatMap((row) =>
    row.status === "ok" ? [row.lead.phone] : [],
  );
  const known = phones.length
    ? await db.lead.findMany({
        where: { phone: { in: phones } },
        select: {
          phone: true,
          code: true,
          assignedPartner: { select: { name: true } },
        },
      })
    : [];
  const existingByPhone = new Map(
    known.flatMap((lead) =>
      lead.phone
        ? [
            [
              lead.phone,
              {
                code: lead.code,
                partnerName: lead.assignedPartner?.name ?? null,
              },
            ] as const,
          ]
        : [],
    ),
  );

  const counts: PreviewCounts = {
    total: planned.length,
    fresh: 0,
    existing: 0,
    existingWithPartner: 0,
    invalid: 0,
    repeated: 0,
  };
  for (const row of planned) {
    if (row.status === "invalid") counts.invalid += 1;
    else if (row.status === "repeated") counts.repeated += 1;
    else {
      const hit = existingByPhone.get(row.lead.phone);
      if (!hit) counts.fresh += 1;
      else {
        counts.existing += 1;
        if (hit.partnerName) counts.existingWithPartner += 1;
      }
    }
  }

  return {
    planned,
    counts,
    missing: missingRequired(item.mapping),
    unmatched: unmatchedColumns(item.headers, item.mapping),
    existingByPhone,
  };
}

/** A starting mapping for a freshly read sheet. */
export function startingMapping(headers: string[]): ColumnMapping {
  return detectMapping(headers);
}

export type ApplyResult =
  | {
      ok: true;
      summary: {
        created: number;
        keptExisting: number;
        keptWithPartner: number;
        invalid: number;
        repeated: number;
        assigned: number;
      };
    }
  | { ok: false; reason: string };

/**
 * Saves every valid row in one transaction. A number already in the CRM is
 * never made a second lead and never moves to another partner: the enquiry is
 * added to its history, and the count is reported back to the admin.
 */
export async function applyImport(
  id: string,
  actorId: string,
): Promise<ApplyResult> {
  const item = await loadImport(id);
  if (!item || item.status !== "previewed") {
    return {
      ok: false,
      reason: "This import has already been applied or discarded.",
    };
  }
  if (item.rows.length > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      reason: `Import at most ${MAX_IMPORT_ROWS} rows at a time.`,
    };
  }
  const missing = missingRequired(item.mapping);
  if (missing.length > 0) {
    return {
      ok: false,
      reason: "Match the name and mobile number columns first.",
    };
  }

  const consentTextId = await adminConsentTextId();
  if (!consentTextId) {
    return {
      ok: false,
      reason: "Something went wrong at our end. Please try again later.",
    };
  }

  // Only active partners can be given work.
  const partners = item.options.partnerIds.length
    ? await db.user.findMany({
        where: {
          id: { in: item.options.partnerIds },
          role: "partner",
          status: "active",
        },
        select: { id: true },
      })
    : [];
  if (partners.length !== item.options.partnerIds.length) {
    return {
      ok: false,
      reason: "One of the chosen partners is no longer active. Choose again.",
    };
  }
  const partnerIds = item.options.partnerIds;

  const planned = planLeadImport({
    rows: item.rows,
    mapping: item.mapping,
    defaults: {
      source: item.options.defaultSource,
      campaign: item.options.campaign,
    },
  });

  const states = await db.state.findMany({
    select: { id: true, nameI18n: true },
  });
  const stateIdByName = new Map(
    states.flatMap((state) => {
      const name = (state.nameI18n as { en?: string } | null)?.en;
      return name ? [[name.trim().toLowerCase(), state.id] as const] : [];
    }),
  );

  const summary = {
    created: 0,
    keptExisting: 0,
    keptWithPartner: 0,
    invalid: 0,
    repeated: 0,
    assigned: 0,
  };

  // Who got which new rows, for one email per partner afterwards.
  const assigned = new Map<string, string[]>();
  await db.$transaction(
    async (tx) => {
      for (const row of planned) {
        if (row.status === "invalid") {
          summary.invalid += 1;
          continue;
        }
        if (row.status === "repeated") {
          summary.repeated += 1;
          continue;
        }

        const lead = row.lead;
        // The next partner in turn, used only if this row turns out to be new.
        const partnerId =
          partnerIds.length === 0
            ? null
            : partnerIds[summary.created % partnerIds.length]!;

        const saved = await saveLead(tx, {
          name: lead.name,
          phone: lead.phone,
          whatsappPhone: lead.whatsappPhone,
          email: lead.email,
          classQualification: lead.classQualification,
          courseText: lead.courseText,
          cityText: lead.cityText,
          stateId: lead.stateText
            ? (stateIdByName.get(lead.stateText.trim().toLowerCase()) ?? null)
            : null,
          entranceExam: lead.entranceExam,
          percentage: lead.percentage,
          budget: lead.budget,
          sourceChannel: lead.sourceChannel,
          campaign: lead.campaign,
          remarks: lead.remarks,
          enquiryDate: lead.enquiryDate
            ? new Date(`${lead.enquiryDate}T00:00:00Z`)
            : null,
          origin: "import",
          partnerId,
          actorId,
          consentTextId,
        });

        if (saved.kind === "created") {
          summary.created += 1;
          if (partnerId) {
            summary.assigned += 1;
            assigned.set(partnerId, [
              ...(assigned.get(partnerId) ?? []),
              saved.code,
            ]);
          }
        } else {
          summary.keptExisting += 1;
          if (saved.partnerName) summary.keptWithPartner += 1;
        }
      }

      const marked = await tx.leadImport.updateMany({
        where: { id, status: "previewed" },
        data: { status: "applied", appliedAt: new Date(), summary },
      });
      if (marked.count !== 1) throw new Error("Import already applied.");
    },
    // A big sheet is many small writes; the default 5 seconds would cut it off.
    { timeout: 5 * 60 * 1000, maxWait: 30 * 1000 },
  );

  await notifyPartnersAssigned(assigned);
  return { ok: true, summary };
}
