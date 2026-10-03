import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import {
  DocumentUploadForm,
  StudentDocumentList,
} from "@/components/documents/student-documents";
import { getSignedInUser } from "@/lib/auth/session";
import { listStudentDocuments } from "@/lib/documents/documents";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Student");
  return { title: t("navDocuments") };
}

/**
 * Documents (DASH-02): the student's marksheets, ID proof and photos, for
 * their mentor to check. Private: only they, their mentor and the admin can
 * open them; the student can delete any of theirs at any time.
 */
export default async function StudentDocumentsPage({
  params,
}: PageProps<"/[locale]/student/documents">) {
  const { locale } = await params;
  const user = await getSignedInUser();
  const [t, documents] = await Promise.all([
    getTranslations("Student"),
    user ? listStudentDocuments(user.id) : [],
  ]);
  const day = new Intl.DateTimeFormat(`${locale}-IN`, {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("documentsTitle")}</h1>
        <p className="mt-1 text-gray-600">{t("documentsIntro")}</p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-sm text-green-800">
          <Lock aria-hidden="true" className="size-4" />
          {t("documentsPrivate")}
        </p>
      </div>

      <DocumentUploadForm />

      {documents.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-600">
          {t("noDocuments")}
        </p>
      ) : (
        <StudentDocumentList
          documents={documents.map((doc) => ({
            id: doc.id,
            type: doc.type,
            fileName: doc.fileName,
            sizeBytes: doc.sizeBytes,
            uploadedOn: day.format(doc.createdAt),
            verified: doc.verified,
          }))}
        />
      )}
    </div>
  );
}
