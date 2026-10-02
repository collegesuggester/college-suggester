import writeXlsxFile from "write-excel-file/node";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import {
  PAYMENT_EXPORT_HEADINGS,
  parsePaymentFilters,
  paymentExportFileName,
  paymentExportRow,
} from "@/lib/payments/admin-filters";
import { listPaymentsForExport } from "@/lib/payments/payment-lists";

/**
 * Downloads the orders the admin is looking at as an Excel file, for the
 * accountant (PAY). Checked here on every request, because a link can be
 * shared: admins only, never editors or partners. The same filters as the
 * Payments page apply, so "export what I see" does what it says.
 */
export async function GET(request: Request) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "payments.read")) {
    return new Response("You can't export payments.", { status: 403 });
  }

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const orders = await listPaymentsForExport(parsePaymentFilters(params));

  const buffer = await writeXlsxFile([
    {
      sheet: "Payments",
      data: [
        PAYMENT_EXPORT_HEADINGS.map((heading) => ({
          value: heading,
          fontWeight: "bold" as const,
        })),
        ...orders.map((order) =>
          paymentExportRow(order).map((value) =>
            value === "" ? null : { value },
          ),
        ),
      ],
    },
  ]).toBuffer();

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${paymentExportFileName(new Date())}"`,
      // Personal and financial data: never kept by a browser or proxy cache.
      "Cache-Control": "no-store",
    },
  });
}
