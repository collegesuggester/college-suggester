"use client";

import { useActionState } from "react";

import { Badge } from "@/components/ui/badge";
import {
  type DocumentState,
  setDocumentVerified,
} from "@/lib/documents/document-actions";
import {
  DOCUMENT_TYPE_LABELS,
  type DocumentType,
  formatFileSize,
} from "@/lib/documents/rules";

export type PanelDocument = {
  id: string;
  type: DocumentType;
  fileName: string;
  sizeBytes: number;
  uploadedOn: string;
  verified: boolean;
};

function VerifyButton({ doc }: { doc: PanelDocument }) {
  const [state, action, pending] = useActionState<DocumentState, FormData>(
    setDocumentVerified,
    { status: "idle" },
  );
  return (
    <form action={action} className="inline-flex items-center gap-2">
      <input type="hidden" name="id" value={doc.id} />
      <input type="hidden" name="verified" value={String(!doc.verified)} />
      <button
        type="submit"
        disabled={pending}
        className="min-h-9 rounded-md px-2 text-sm font-medium text-primary-700 hover:bg-primary-50 disabled:text-gray-400"
      >
        {doc.verified ? "Undo checked" : "Mark checked"}
      </button>
      {state.status === "error" && (
        <span role="alert" className="text-sm text-red-700">
          Not saved. Reload the page.
        </span>
      )}
    </form>
  );
}

/**
 * A student's documents on the lead, for their mentor and the admin. "Open"
 * goes through the access check every time (and is logged); "Mark checked"
 * tells the student the original has been seen.
 */
export function DocumentsPanel({ documents }: { documents: PanelDocument[] }) {
  if (documents.length === 0) {
    return (
      <p className="text-sm text-gray-600">
        No documents yet. The student uploads them in their own area.
      </p>
    );
  }
  return (
    <ul aria-label="Documents" className="grid gap-2">
      {documents.map((doc) => (
        <li
          key={doc.id}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-gray-200 bg-white p-3 text-sm"
        >
          <span className="font-medium text-ink">
            {DOCUMENT_TYPE_LABELS[doc.type]}
          </span>
          {doc.verified && <Badge tone="green">Checked</Badge>}
          <span className="min-w-0 truncate text-gray-500">
            {doc.fileName} · {formatFileSize(doc.sizeBytes)} · {doc.uploadedOn}
          </span>
          <span className="ms-auto flex items-center gap-1">
            <a
              href={`/api/documents/${doc.id}`}
              target="_blank"
              rel="noopener"
              className="min-h-9 rounded-md px-2 py-1.5 font-medium text-primary-700 hover:bg-primary-50"
            >
              Open
            </a>
            <VerifyButton doc={doc} />
          </span>
        </li>
      ))}
    </ul>
  );
}
