import { audit } from "@/lib/audit/audit";
import { getSignedInUser } from "@/lib/auth/session";
import { findDocumentFor, readDocumentFile } from "@/lib/documents/documents";

/**
 * Opens one student document (DASH-02). Checked on every request: only the
 * student it belongs to, their mentor or the admin; everyone else gets "not
 * found", the same as a document that doesn't exist, so ids can't be probed.
 *
 * Photos open in the browser, in a sandbox that can't run anything. PDFs are
 * always downloaded, to open in the person's own PDF reader: a PDF can carry
 * scripts, and is never run on our site. Never cached.
 * Staff opening a student's document is written to the activity log.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/documents/[id]">,
) {
  const user = await getSignedInUser();
  const { id } = await params;
  const doc = user ? await findDocumentFor(user, id) : null;
  const data = doc ? await readDocumentFile(doc.filePath) : null;
  if (!user || !doc || !data) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (!doc.isOwner) {
    await audit({
      action: "lead.document_view",
      entityType: "lead",
      entityId: doc.leadId,
      entityLabel: doc.leadCode,
      summary: `${user.name} opened a document of ${doc.leadCode ?? "a student"}.`,
      changes: { documentId: doc.id },
    });
  }

  const download =
    doc.mime === "application/pdf" ||
    new URL(request.url).searchParams.get("download") === "1";
  // RFC 6266: an ASCII fallback, and the real name (any script) encoded.
  const ascii = doc.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": doc.mime,
      "Content-Length": String(data.byteLength),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
      "Content-Security-Policy":
        "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
