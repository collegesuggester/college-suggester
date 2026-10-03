/**
 * Students' documents (DASH-02 "Documents"): what may be uploaded, how it is
 * named on disk, and the words in the panels. Pure, so every rule is tested.
 *
 * Marksheets and ID proofs are personal data (DPDP): they are kept in a
 * private folder, never under a public address, and only the student, their
 * mentor and the admin can open them (lib/documents/access.ts).
 */

export const DOCUMENT_TYPES = [
  "marksheet_10",
  "marksheet_12",
  "id_proof",
  "photo",
  "other",
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export function isDocumentType(value: unknown): value is DocumentType {
  return (
    typeof value === "string" && DOCUMENT_TYPES.includes(value as DocumentType)
  );
}

/** What each type is called in the panels. Staff pages are English only. */
export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  marksheet_10: "Class 10 marksheet",
  marksheet_12: "Class 12 marksheet",
  id_proof: "ID proof",
  photo: "Photo",
  other: "Other",
};

/** A phone photo or a scanned PDF fits; bigger is a mistake. */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

/** Enough for every certificate an admission needs. */
export const MAX_DOCUMENTS_PER_STUDENT = 20;

/** For the file picker. The server checks the bytes, not this. */
export const DOCUMENT_ACCEPT = "application/pdf,image/jpeg,image/png";

export type DocumentFormat = "pdf" | "jpeg" | "png";

export const FORMAT_MIME: Record<DocumentFormat, string> = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
};

/**
 * What the file really is, from its first bytes — never from its name or
 * the type the browser claims, both of which anyone can change.
 */
export function detectDocumentFormat(bytes: Uint8Array): DocumentFormat | null {
  const starts = (signature: number[]) =>
    bytes.length >= signature.length &&
    signature.every((byte, index) => bytes[index] === byte);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf"; // "%PDF-"
  if (starts([0xff, 0xd8, 0xff])) return "jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  return null;
}

/**
 * The name shown in lists: the student's own file name, tidied. Letters in
 * any script are kept; path parts, control characters and anything a
 * header could trip on are not.
 */
export function cleanFileName(name: string, format: DocumentFormat): string {
  const base = (name.split(/[\\/]/).pop() ?? "")
    .replace(/\.[^.]*$/, "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N} ._()-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  const extension = format === "jpeg" ? "jpg" : format;
  return `${base || "document"}.${extension}`;
}

/** Where a document lives inside the uploads folder: random, never reused. */
export function documentPath(id: string, format: DocumentFormat, at: Date) {
  const year = at.getUTCFullYear();
  const month = String(at.getUTCMonth() + 1).padStart(2, "0");
  // Images are re-saved as JPEG (see documents.ts), PDFs keep their bytes.
  const extension = format === "pdf" ? "pdf" : "jpg";
  return `documents/${year}/${month}/${id}.${extension}`;
}

const SAFE_DOCUMENT_PATH =
  /^documents\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:pdf|jpg)$/;

/** Only paths we wrote ourselves are ever read from disk. */
export function isSafeDocumentPath(path: string): boolean {
  return SAFE_DOCUMENT_PATH.test(path);
}

/** "1.2 MB", "380 KB": sizes as people read them. */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
