import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import type { SignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { MAX_INPUT_PIXELS } from "@/lib/media/image-rules";
import { uploadsDir } from "@/lib/media/storage";

import {
  cleanFileName,
  detectDocumentFormat,
  documentPath,
  type DocumentFormat,
  type DocumentType,
  FORMAT_MIME,
  isSafeDocumentPath,
  MAX_DOCUMENT_BYTES,
} from "./rules";

/**
 * Storing and finding students' documents (DASH-02). The files sit in the
 * uploads folder's documents/ subfolder, so the nightly backup keeps them,
 * but no public address reaches them: /media serves only the website's own
 * images, and documents are read through /api/documents/<id>, which checks
 * who is asking every time (canOpenDocument below).
 */

function absolute(filePath: string): string | null {
  if (!isSafeDocumentPath(filePath)) return null;
  const root = uploadsDir();
  const full = path.resolve(root, filePath);
  return full.startsWith(root + path.sep) ? full : null;
}

export type PreparedDocument =
  | { ok: true; data: Buffer; format: DocumentFormat }
  | { ok: false; reason: "tooBig" | "notAllowed" | "unreadable" };

/**
 * Checks an upload and gets it ready to keep. PDFs are kept as they are.
 * Photos are re-saved as JPEG, turned the right way up and stripped of
 * everything but the picture: no camera details, no GPS location.
 */
export async function prepareDocument(data: Buffer): Promise<PreparedDocument> {
  if (data.byteLength === 0 || data.byteLength > MAX_DOCUMENT_BYTES) {
    return { ok: false, reason: "tooBig" };
  }
  const format = detectDocumentFormat(data);
  if (!format) return { ok: false, reason: "notAllowed" };
  if (format === "pdf") return { ok: true, data, format };
  try {
    const clean = await sharp(data, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: "error",
    })
      .rotate()
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
    if (clean.byteLength > MAX_DOCUMENT_BYTES) {
      return { ok: false, reason: "tooBig" };
    }
    return { ok: true, data: clean, format };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}

/** Saves a prepared document and its row; returns the new id. */
export async function storeDocument(input: {
  studentUserId: string;
  type: DocumentType;
  originalName: string;
  prepared: { data: Buffer; format: DocumentFormat };
}): Promise<string> {
  const id = randomUUID();
  const filePath = documentPath(id, input.prepared.format, new Date());
  const target = absolute(filePath);
  if (!target) throw new Error(`Refusing to write document path: ${filePath}`);

  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, input.prepared.data);
  await rename(temporary, target);

  try {
    await db.studentDocument.create({
      data: {
        id,
        studentUserId: input.studentUserId,
        type: input.type,
        fileName: cleanFileName(input.originalName, input.prepared.format),
        filePath,
        mime:
          input.prepared.format === "pdf" ? FORMAT_MIME.pdf : FORMAT_MIME.jpeg,
        sizeBytes: input.prepared.data.byteLength,
      },
    });
  } catch (error) {
    // No row, no file: never leave an orphan nobody can reach or delete.
    await rm(target, { force: true });
    throw error;
  }
  return id;
}

export async function readDocumentFile(
  filePath: string,
): Promise<Buffer | null> {
  const target = absolute(filePath);
  if (!target) return null;
  try {
    // Under the uploads folder (storage.ts), not part of the build.
    return await readFile(/* turbopackIgnore: true */ target);
  } catch {
    return null;
  }
}

export async function removeDocumentFile(filePath: string): Promise<void> {
  const target = absolute(filePath);
  if (target) await rm(target, { force: true });
}

export type DocumentRow = {
  id: string;
  type: DocumentType;
  fileName: string;
  sizeBytes: number;
  createdAt: Date;
  verified: boolean;
};

const rowSelect = {
  id: true,
  type: true,
  fileName: true,
  sizeBytes: true,
  createdAt: true,
  verifiedAt: true,
} as const;

function toRow(row: {
  id: string;
  type: DocumentType;
  fileName: string;
  sizeBytes: number;
  createdAt: Date;
  verifiedAt: Date | null;
}): DocumentRow {
  return {
    id: row.id,
    type: row.type,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt,
    verified: row.verifiedAt !== null,
  };
}

/** The signed-in student's own documents, newest first. */
export async function listStudentDocuments(
  studentUserId: string,
): Promise<DocumentRow[]> {
  const rows = await db.studentDocument.findMany({
    where: { studentUserId },
    orderBy: { createdAt: "desc" },
    select: rowSelect,
  });
  return rows.map(toRow);
}

/** Each lead's student's documents, for the panels (callers check access). */
export async function listDocumentsForLeads(
  leadCodes: string[],
): Promise<Map<string, DocumentRow[]>> {
  const byLead = new Map<string, DocumentRow[]>();
  if (leadCodes.length === 0) return byLead;
  const rows = await db.studentDocument.findMany({
    where: { student: { studentLead: { code: { in: leadCodes } } } },
    orderBy: { createdAt: "desc" },
    select: {
      ...rowSelect,
      student: { select: { studentLead: { select: { code: true } } } },
    },
  });
  for (const row of rows) {
    const code = row.student.studentLead?.code;
    if (code) byLead.set(code, [...(byLead.get(code) ?? []), toRow(row)]);
  }
  return byLead;
}

/**
 * Who may open (or verify) a document: the student it belongs to; the admin
 * (anyone who may read every lead); the partner the student's lead is
 * assigned to. Nobody else, not even other students or partners.
 */
export async function findDocumentFor(
  user: SignedInUser,
  documentId: string,
): Promise<{
  id: string;
  filePath: string;
  fileName: string;
  mime: string;
  studentUserId: string;
  leadId: string | null;
  leadCode: string | null;
  isOwner: boolean;
} | null> {
  if (!/^[0-9a-f-]{36}$/i.test(documentId)) return null;
  const doc = await db.studentDocument.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      filePath: true,
      fileName: true,
      mime: true,
      studentUserId: true,
      student: {
        select: {
          studentLead: {
            select: { id: true, code: true, assignedPartnerId: true },
          },
        },
      },
    },
  });
  if (!doc) return null;
  const lead = doc.student.studentLead;
  const isOwner = user.role === "student" && user.id === doc.studentUserId;
  const isAdmin = user.role === "admin" || user.role === "super_admin";
  const isMentor =
    user.role === "partner" &&
    lead !== null &&
    lead.assignedPartnerId === user.id;
  if (!isOwner && !isAdmin && !isMentor) return null;
  return {
    id: doc.id,
    filePath: doc.filePath,
    fileName: doc.fileName,
    mime: doc.mime,
    studentUserId: doc.studentUserId,
    leadId: lead?.id ?? null,
    leadCode: lead?.code ?? null,
    isOwner,
  };
}
