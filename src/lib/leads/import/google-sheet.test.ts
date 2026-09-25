import { describe, expect, it } from "vitest";

import { googleSheetCsvUrl } from "./google-sheet";

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789";

describe("googleSheetCsvUrl", () => {
  it("turns a sheet link into its CSV download address", () => {
    expect(
      googleSheetCsvUrl(`https://docs.google.com/spreadsheets/d/${ID}/edit`),
    ).toBe(`https://docs.google.com/spreadsheets/d/${ID}/export?format=csv`);
  });

  it("keeps the tab the link points at", () => {
    expect(
      googleSheetCsvUrl(
        `https://docs.google.com/spreadsheets/d/${ID}/edit#gid=98765`,
      ),
    ).toBe(
      `https://docs.google.com/spreadsheets/d/${ID}/export?format=csv&gid=98765`,
    );
  });

  it("refuses anything that is not a Google Sheets link", () => {
    for (const link of [
      "http://docs.google.com/spreadsheets/d/" + ID,
      "https://evil.example/spreadsheets/d/" + ID,
      "https://docs.google.com.evil.example/spreadsheets/d/" + ID,
      "https://docs.google.com/document/d/" + ID,
      "https://docs.google.com/spreadsheets/d/short",
      "https://169.254.169.254/latest/meta-data",
      "not a link",
      "",
    ]) {
      expect(googleSheetCsvUrl(link)).toBeNull();
    }
  });

  it("never carries pasted extras into the address it fetches", () => {
    const url = googleSheetCsvUrl(
      `https://docs.google.com/spreadsheets/d/${ID}/edit?x=http://evil#gid=1`,
    );
    expect(url).toBe(
      `https://docs.google.com/spreadsheets/d/${ID}/export?format=csv&gid=1`,
    );
  });
});
