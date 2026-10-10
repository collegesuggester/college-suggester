import "server-only";

import writeXlsxFile from "write-excel-file/node";

import type { Sheet } from "./report-export";

/** The sheets as a downloaded .xlsx, never cached (it holds business figures). */
export async function xlsxResponse(
  sheets: Sheet[],
  fileName: string,
): Promise<Response> {
  const buffer = await writeXlsxFile(
    sheets.map((sheet) => ({
      sheet: sheet.name,
      data: [
        sheet.headings.map((heading) => ({
          value: heading,
          fontWeight: "bold" as const,
        })),
        ...sheet.rows.map((row) =>
          row.map((value) => (value === "" ? null : { value })),
        ),
      ],
    })),
  ).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
