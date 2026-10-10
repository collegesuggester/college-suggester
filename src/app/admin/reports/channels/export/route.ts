import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getChannelReport } from "@/lib/reports/channel-report";
import { readPeriod } from "@/lib/reports/partner-performance";
import {
  channelReportSheets,
  reportFileName,
} from "@/lib/reports/report-export";
import { xlsxResponse } from "@/lib/reports/xlsx-response";

/**
 * The Channels report as Excel (channels, then campaigns), for the period
 * on the page. The same people as the page; money only for those who may
 * see it.
 */
export async function GET(request: Request) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "partners.manage")) {
    return new Response("You can't download this report.", { status: 403 });
  }
  const days = readPeriod(new URL(request.url).searchParams.get("days"));
  const report = await getChannelReport(days);
  return xlsxResponse(
    channelReportSheets(report, { showMoney: can(user.role, "payments.read") }),
    reportFileName("channel", days, new Date()),
  );
}
