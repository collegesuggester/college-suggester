import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { readPeriod } from "@/lib/reports/partner-performance";
import { getPartnerReport } from "@/lib/reports/partner-report";
import {
  partnerReportSheet,
  reportFileName,
} from "@/lib/reports/report-export";
import { xlsxResponse } from "@/lib/reports/xlsx-response";

/**
 * The Partner performance report as Excel, for the period on the page.
 * Checked on every request, because a link can be shared: admins who manage
 * partners; the sales column only for those who may see money.
 */
export async function GET(request: Request) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "partners.manage")) {
    return new Response("You can't download this report.", { status: 403 });
  }
  const days = readPeriod(new URL(request.url).searchParams.get("days"));
  const { rows } = await getPartnerReport(days);
  return xlsxResponse(
    [partnerReportSheet(rows, { showMoney: can(user.role, "payments.read") })],
    reportFileName("partner", days, new Date()),
  );
}
