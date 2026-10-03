"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit/audit";
import { getSignedInUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createRateLimiter } from "@/lib/security/rate-limit";

import {
  findDocumentFor,
  prepareDocument,
  removeDocumentFile,
  storeDocument,
} from "./documents";
import {
  DOCUMENT_TYPE_LABELS,
  isDocumentType,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENTS_PER_STUDENT,
} from "./rules";

/**
 * Students' documents (DASH-02): a student uploads and deletes their own;
 * their mentor or the admin marks one as checked. Everything is checked
 * here again, since a Server Action can be called directly. The activity
 * log names the document type and the lead, never the file's contents.
 */

export type DocumentState =
  | { status: "idle" }
  | { status: "saved" }
  | {
      status: "error";
      reason:
        | "signIn"
        | "type"
        | "noFile"
        | "tooBig"
        | "notAllowed"
        | "unreadable"
        | "tooMany"
        | "notFound";
    };

const uploadLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

async function studentLabel(userId: string): Promise<{
  label: string;
  leadId: string | null;
}> {
  const lead = await db.lead.findFirst({
    where: { studentUserId: userId },
    select: { id: true, code: true },
  });
  return {
    label: lead ? `Student (${lead.code})` : "Student",
    leadId: lead?.id ?? null,
  };
}

export async function uploadDocument(
  _previous: DocumentState,
  formData: FormData,
): Promise<DocumentState> {
  const user = await getSignedInUser();
  if (user?.role !== "student") return { status: "error", reason: "signIn" };
  if (!uploadLimiter.check(user.id).allowed) {
    return { status: "error", reason: "tooMany" };
  }

  const type = formData.get("type");
  if (!isDocumentType(type)) return { status: "error", reason: "type" };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", reason: "noFile" };
  }
  // Refused before reading it, so a huge file costs nothing.
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { status: "error", reason: "tooBig" };
  }
  const count = await db.studentDocument.count({
    where: { studentUserId: user.id },
  });
  if (count >= MAX_DOCUMENTS_PER_STUDENT) {
    return { status: "error", reason: "tooMany" };
  }

  const prepared = await prepareDocument(Buffer.from(await file.arrayBuffer()));
  if (!prepared.ok) return { status: "error", reason: prepared.reason };

  const id = await storeDocument({
    studentUserId: user.id,
    type,
    originalName: file.name,
    prepared,
  });

  const who = await studentLabel(user.id);
  await audit({
    action: "student.document_upload",
    entityType: who.leadId ? "lead" : "account",
    entityId: who.leadId ?? user.id,
    entityLabel: who.label,
    summary: `${who.label} uploaded a document: ${DOCUMENT_TYPE_LABELS[type]}.`,
    changes: { documentId: id, type },
  });
  revalidatePath("/[locale]/student/documents", "page");
  return { status: "saved" };
}

/** A student deletes one of their own documents (DPDP: theirs to remove). */
export async function deleteDocument(
  _previous: DocumentState,
  formData: FormData,
): Promise<DocumentState> {
  const user = await getSignedInUser();
  if (user?.role !== "student") return { status: "error", reason: "signIn" };
  const doc = await findDocumentFor(user, String(formData.get("id") ?? ""));
  if (!doc?.isOwner) return { status: "error", reason: "notFound" };

  const row = await db.studentDocument.delete({
    where: { id: doc.id },
    select: { type: true },
  });
  await removeDocumentFile(doc.filePath);

  const who = await studentLabel(user.id);
  await audit({
    action: "student.document_delete",
    entityType: who.leadId ? "lead" : "account",
    entityId: who.leadId ?? user.id,
    entityLabel: who.label,
    summary: `${who.label} deleted a document: ${DOCUMENT_TYPE_LABELS[row.type]}.`,
  });
  revalidatePath("/[locale]/student/documents", "page");
  return { status: "saved" };
}

/** The mentor or the admin has checked the document against the original. */
export async function setDocumentVerified(
  _previous: DocumentState,
  formData: FormData,
): Promise<DocumentState> {
  const user = await getSignedInUser();
  if (!user || user.role === "student" || user.role === "content_editor") {
    return { status: "error", reason: "signIn" };
  }
  const doc = await findDocumentFor(user, String(formData.get("id") ?? ""));
  if (!doc) return { status: "error", reason: "notFound" };
  const verified = formData.get("verified") === "true";

  const row = await db.studentDocument.update({
    where: { id: doc.id },
    data: verified
      ? { verifiedAt: new Date(), verifiedById: user.id }
      : { verifiedAt: null, verifiedById: null },
    select: { type: true },
  });
  await audit({
    action: verified ? "lead.document_verify" : "lead.document_unverify",
    entityType: "lead",
    entityId: doc.leadId,
    entityLabel: doc.leadCode,
    summary: `${doc.leadCode ?? "A student"}: ${DOCUMENT_TYPE_LABELS[row.type]} ${verified ? "marked checked" : "no longer marked checked"}.`,
  });
  if (doc.leadCode) revalidatePath(`/admin/leads/${doc.leadCode}`);
  revalidatePath("/partner");
  return { status: "saved" };
}
