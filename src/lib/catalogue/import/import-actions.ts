"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import readXlsxFile from "read-excel-file/node";

import type { Prisma } from "@/generated/prisma/client";
import { audit } from "@/lib/audit/audit";
import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { applyImportPlan, loadImportLookups } from "./import-db";
import { type ImportIssue, type ImportPlan, planImport } from "./plan";

/**
 * Importing the University Data Template (ADM-02).
 *
 * Two steps, as a person would want them: Preview reads and checks the whole
 * file and shows what would happen, saving nothing; Confirm applies exactly
 * that preview, all of it or none of it. A preview older than an hour must be
 * uploaded again, because the catalogue may have changed since.
 */

export type ImportState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "applied"; message: string };

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PREVIEW_LIFETIME_MS = 60 * 60 * 1000;

const NOT_ALLOWED: ImportState = {
  status: "error",
  message: "You can't import universities.",
};

export async function previewUniversityImport(
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const editor = await requireContentEditor();
  if (!editor) return NOT_ALLOWED;

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return {
      status: "error",
      message: "Choose the filled-in template (.xlsx).",
    };
  }
  if (!/\.xlsx$/i.test(file.name)) {
    return {
      status: "error",
      message:
        "That isn't an Excel .xlsx file. Save the template as .xlsx and try again.",
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      status: "error",
      message: "That file is larger than 10 MB. Split it into smaller batches.",
    };
  }

  let sheets: { name: string; data: unknown[][] }[];
  try {
    const workbook = await readXlsxFile(Buffer.from(await file.arrayBuffer()));
    sheets = workbook.map((sheet) => ({ name: sheet.sheet, data: sheet.data }));
  } catch {
    return {
      status: "error",
      message:
        "That file couldn't be read as an Excel workbook. Open it in Excel, save it as .xlsx, and try again.",
    };
  }

  const { plan, issues, summary } = planImport(
    sheets,
    await loadImportLookups(),
  );

  const saved = await db.catalogueImport.create({
    data: {
      fileName: file.name.slice(0, 200),
      plan: plan as unknown as Prisma.InputJsonValue,
      issues: issues as unknown as Prisma.InputJsonValue,
      summary: summary as unknown as Prisma.InputJsonValue,
      createdById: editor.id,
    },
    select: { id: true },
  });
  await audit({
    action: "catalogue_import.upload",
    entityType: "catalogue_import",
    entityId: saved.id,
    entityLabel: file.name.slice(0, 200),
    summary: `Uploaded ${file.name.slice(0, 200)} for a university import preview. Nothing saved yet.`,
  });

  revalidatePath("/admin/universities/import");
  redirect(`/admin/universities/import/${saved.id}` as Route);
}

export async function applyUniversityImport(
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const id = String(formData.get("id") ?? "");
  const found = await db.catalogueImport.findUnique({
    where: { id },
    select: {
      status: true,
      plan: true,
      issues: true,
      createdAt: true,
      fileName: true,
    },
  });
  if (!found)
    return { status: "error", message: "That import no longer exists." };
  if (found.status !== "previewed") {
    return {
      status: "error",
      message: "This import has already been applied or discarded.",
    };
  }
  if (Date.now() - found.createdAt.getTime() > PREVIEW_LIFETIME_MS) {
    return {
      status: "error",
      message:
        "This preview is more than an hour old and the catalogue may have changed. Upload the file again.",
    };
  }
  const issues = found.issues as unknown as ImportIssue[];
  if (issues.some((issue) => issue.level === "error")) {
    return {
      status: "error",
      message: "Fix the problems in the file and upload it again.",
    };
  }

  let applied: boolean;
  try {
    applied = await applyImportPlan(id, found.plan as unknown as ImportPlan);
  } catch {
    // The transaction rolled back: nothing from the file was saved.
    return {
      status: "error",
      message:
        "The import stopped and nothing was saved. The catalogue probably changed since the preview. Upload the file again.",
    };
  }
  if (!applied) {
    return {
      status: "error",
      message: "This import has already been applied or discarded.",
    };
  }

  revalidatePath("/admin/universities", "layout");
  const plan = found.plan as unknown as ImportPlan;
  await audit({
    action: "catalogue_import.apply",
    entityType: "catalogue_import",
    entityId: id,
    entityLabel: found.fileName,
    summary: `Imported ${found.fileName}: ${plan.universities.length} universities, ${plan.courses.length} course rows, ${plan.dates.length} dates, ${plan.scholarships.length} scholarships, ${plan.faqs.length} FAQs.`,
    changes: {
      universities: plan.universities.length,
      courses: plan.courses.length,
      dates: plan.dates.length,
      scholarships: plan.scholarships.length,
      faqs: plan.faqs.length,
    },
  });
  return {
    status: "applied",
    message: "Imported. Everything in the file is now in the catalogue.",
  };
}

export async function discardUniversityImport(
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;
  const id = String(formData.get("id") ?? "");
  const { count } = await db.catalogueImport.updateMany({
    where: { id, status: "previewed" },
    data: { status: "discarded" },
  });
  if (count > 0) {
    await audit({
      action: "catalogue_import.discard",
      entityType: "catalogue_import",
      entityId: id,
      entityLabel:
        (
          await db.catalogueImport.findUnique({
            where: { id },
            select: { fileName: true },
          })
        )?.fileName ?? null,
      summary: "Discarded a university import preview. Nothing was saved.",
    });
  }
  revalidatePath("/admin/universities/import");
  redirect("/admin/universities/import");
}
