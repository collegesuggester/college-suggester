/**
 * A Google Sheets link → the address that downloads it as CSV (LEAD-08).
 *
 * The server fetches this address, so it must never be steered anywhere else:
 * only https://docs.google.com/spreadsheets/d/<id>/… is accepted, and the
 * address fetched is rebuilt from the sheet's id and tab number alone, never
 * from the pasted text (no server-side request forgery). Pure, so it is
 * unit-tested.
 */

const SHEET_LINK =
  /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{20,100})(?:[/?#].*)?$/;

export function googleSheetCsvUrl(link: string): string | null {
  const text = link.trim();
  const match = SHEET_LINK.exec(text);
  if (!match) return null;

  // The tab: ...#gid=123 or ...?gid=123. No tab named = the first one.
  const gid = /[#?&]gid=([0-9]{1,12})/.exec(text)?.[1];
  const id = match[1]!;
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
}
