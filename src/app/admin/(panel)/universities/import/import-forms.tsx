"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  applyUniversityImport,
  discardUniversityImport,
  type ImportState,
  previewUniversityImport,
} from "@/lib/catalogue/import/import-actions";

function Message({ state }: { state: ImportState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  return null;
}

/** Step 1: upload. Checks the whole file; saves nothing yet. */
export function UploadForm() {
  const [state, formAction, pending] = useActionState<ImportState, FormData>(
    previewUniversityImport,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="grid gap-3">
      <div>
        <label
          htmlFor="import-file"
          className="block text-sm font-medium text-gray-700"
        >
          Filled-in template
        </label>
        <p id="import-file-hint" className="text-xs text-gray-500">
          The .xlsx file, up to 10 MB. Nothing is saved until you have seen the
          preview and confirmed it.
        </p>
        <input
          id="import-file"
          name="file"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          aria-describedby="import-file-hint"
          className="mt-1 block w-full text-sm text-gray-700 file:me-3 file:min-h-11 file:rounded-md file:border-0 file:bg-primary-50 file:px-4 file:font-semibold file:text-primary-700 hover:file:bg-primary-100"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>
          Check the file
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

/** Step 2: apply exactly what the preview showed, or throw it away. */
export function ConfirmForms({
  id,
  canApply,
}: {
  id: string;
  canApply: boolean;
}) {
  const [applyState, applyAction, applying] = useActionState<
    ImportState,
    FormData
  >(applyUniversityImport, { status: "idle" });
  const [, discardAction, discarding] = useActionState<ImportState, FormData>(
    discardUniversityImport,
    { status: "idle" },
  );

  return (
    <div className="flex flex-wrap items-center gap-3">
      {canApply && (
        <form action={applyAction}>
          <input type="hidden" name="id" value={id} />
          <Button type="submit" variant="cta" loading={applying}>
            Import now
          </Button>
        </form>
      )}
      <form action={discardAction}>
        <input type="hidden" name="id" value={id} />
        <Button type="submit" variant="ghost" loading={discarding}>
          {canApply ? "Cancel" : "Discard this check"}
        </Button>
      </form>
      <Message state={applyState} />
    </div>
  );
}
