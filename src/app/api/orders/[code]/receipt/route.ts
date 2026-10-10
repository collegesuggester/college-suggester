import { getSignedInUser } from "@/lib/auth/session";
import { renderInvoicePdf } from "@/lib/payments/invoice-pdf";
import { getInvoiceDocument } from "@/lib/payments/invoices";
import { normaliseOrderCode } from "@/lib/payments/rules";

/**
 * The receipt or tax invoice for one paid order, as a PDF (PAY-05). Only the
 * student who paid, or an admin who can see payments; anyone else gets "not
 * found", the same as an order that doesn't exist, so codes can't be probed.
 * Always downloaded, never cached.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/orders/[code]/receipt">,
) {
  const user = await getSignedInUser();
  const code = normaliseOrderCode((await params).code);
  const doc = user && code ? await getInvoiceDocument(code, user) : null;
  if (!doc) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const pdf = await renderInvoicePdf(doc);
  const name = `${doc.kind === "tax_invoice" ? "invoice" : "receipt"}-${doc.orderCode}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.byteLength),
      "Content-Disposition": `attachment; filename="${name}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
