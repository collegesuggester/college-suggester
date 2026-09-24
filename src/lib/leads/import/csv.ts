/**
 * A small, strict CSV reader (RFC 4180): quoted fields, doubled quotes,
 * commas and line breaks inside quotes, Windows or Unix line ends, and a
 * leading byte-order mark (Excel writes one). Pure, so it is unit-tested.
 *
 * Google Sheets and Excel both export this dialect; nothing fancier is
 * needed, and a hand-written reader means no dependency for one job.
 */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === "") {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  // The last line, when the file doesn't end with a line break.
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Blank lines between records carry nothing.
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}
