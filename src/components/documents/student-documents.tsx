"use client";

import { FileText, ImageIcon, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useId, useRef } from "react";

import { useResetAfterSuccess } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  deleteDocument,
  type DocumentState,
  uploadDocument,
} from "@/lib/documents/document-actions";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_TYPES,
  type DocumentType,
  formatFileSize,
} from "@/lib/documents/rules";

export type StudentDocumentItem = {
  id: string;
  type: DocumentType;
  fileName: string;
  sizeBytes: number;
  uploadedOn: string;
  verified: boolean;
};

const fieldClasses =
  "mt-1 block min-h-12 w-full rounded-md border border-gray-300 bg-white px-3 text-base focus:border-primary-500";

/** Uploading one document (DASH-02). */
export function DocumentUploadForm() {
  const t = useTranslations("Student");
  const id = useId();
  const [state, action, pending] = useActionState<DocumentState, FormData>(
    uploadDocument,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (s) => s.status === "saved");

  return (
    <form
      ref={formRef}
      action={action}
      className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div>
        <label
          htmlFor={`${id}-type`}
          className="block text-sm font-medium text-gray-700"
        >
          {t("documentType")}
        </label>
        <select id={`${id}-type`} name="type" required className={fieldClasses}>
          {DOCUMENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`document_${type}`)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor={`${id}-file`}
          className="block text-sm font-medium text-gray-700"
        >
          {t("documentFile")}
        </label>
        <input
          id={`${id}-file`}
          name="file"
          type="file"
          accept={DOCUMENT_ACCEPT}
          required
          className={`${fieldClasses} py-2 file:me-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:font-medium file:text-primary-700`}
        />
      </div>
      <Button type="submit" size="lg" loading={pending}>
        <Upload aria-hidden="true" className="size-4" />
        {t("uploadDocument")}
      </Button>
      <p className="text-sm text-gray-500 sm:col-span-3">
        {t("documentRules")}
      </p>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-3">
          {t(`documentError_${state.reason}`)}
        </p>
      )}
      {state.status === "saved" && (
        <p role="status" className="text-sm text-green-800 sm:col-span-3">
          {t("documentUploaded")}
        </p>
      )}
    </form>
  );
}

function DeleteButton({
  documentId,
  label,
}: {
  documentId: string;
  label: string;
}) {
  const t = useTranslations("Student");
  const [state, action, pending] = useActionState<DocumentState, FormData>(
    deleteDocument,
    { status: "idle" },
  );
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(t("deleteDocumentConfirm"))) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={documentId} />
      <button
        type="submit"
        disabled={pending}
        aria-label={t("deleteDocumentNamed", { name: label })}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:text-gray-400"
      >
        <Trash2 aria-hidden="true" className="size-4" />
        {t("deleteDocument")}
      </button>
      {state.status === "error" && (
        <span role="alert" className="text-sm text-red-700">
          {t("documentError_notFound")}
        </span>
      )}
    </form>
  );
}

/** The student's documents, with Open and Delete. */
export function StudentDocumentList({
  documents,
}: {
  documents: StudentDocumentItem[];
}) {
  const t = useTranslations("Student");
  return (
    <ul aria-label={t("documentsTitle")} className="grid gap-3">
      {documents.map((doc) => {
        const Icon = doc.fileName.endsWith(".pdf") ? FileText : ImageIcon;
        return (
          <li
            key={doc.id}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">
                {t(`document_${doc.type}`)}
              </p>
              <p className="truncate text-sm text-gray-500">
                {doc.fileName} · {formatFileSize(doc.sizeBytes)} ·{" "}
                {doc.uploadedOn}
              </p>
            </div>
            {doc.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                <ShieldCheck aria-hidden="true" className="size-3.5" />
                {t("documentVerified")}
              </span>
            )}
            <a
              href={`/api/documents/${doc.id}`}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-primary-700 hover:bg-primary-50"
            >
              {t("openDocument")}
            </a>
            <DeleteButton documentId={doc.id} label={doc.fileName} />
          </li>
        );
      })}
    </ul>
  );
}
