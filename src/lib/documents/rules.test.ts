import { describe, expect, it } from "vitest";

import {
  cleanFileName,
  detectDocumentFormat,
  documentPath,
  formatFileSize,
  isDocumentType,
  isSafeDocumentPath,
} from "./rules";

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => new TextEncoder().encode(value);

describe("detectDocumentFormat", () => {
  it("knows PDFs, JPEGs and PNGs by their first bytes", () => {
    expect(detectDocumentFormat(text("%PDF-1.7\n..."))).toBe("pdf");
    expect(detectDocumentFormat(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toBe(
      "jpeg",
    );
    expect(
      detectDocumentFormat(
        bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0),
      ),
    ).toBe("png");
  });

  it("refuses everything else, whatever its name says", () => {
    expect(detectDocumentFormat(text("<html><script>"))).toBeNull();
    expect(detectDocumentFormat(text("MZ\x90\x00"))).toBeNull(); // a program
    expect(detectDocumentFormat(text("<svg onload=x>"))).toBeNull();
    expect(detectDocumentFormat(text("%PD"))).toBeNull(); // too short
    expect(detectDocumentFormat(new Uint8Array())).toBeNull();
  });
});

describe("cleanFileName", () => {
  it("keeps the student's name for the file, tidied", () => {
    expect(cleanFileName("12th Marksheet (final).PDF", "pdf")).toBe(
      "12th Marksheet (final).pdf",
    );
    expect(cleanFileName("आधार कार्ड.jpeg", "jpeg")).toBe("आधार कार्ड.jpg");
  });

  it("drops folders, odd characters and header tricks", () => {
    expect(cleanFileName("C:\\Users\\me\\..\\id.png", "png")).toBe("id.png");
    expect(cleanFileName('a"; filename=evil.exe\r\n.pdf', "pdf")).toBe(
      "a filename evil.exe.pdf",
    );
    expect(cleanFileName("", "pdf")).toBe("document.pdf");
    expect(cleanFileName("x".repeat(300), "pdf")).toHaveLength(84);
  });

  it("names the file by what it really is", () => {
    expect(cleanFileName("photo.pdf", "jpeg")).toBe("photo.jpg");
  });
});

describe("documentPath and isSafeDocumentPath", () => {
  const id = "0192f4c1-1111-7aaa-8bbb-123456789abc";

  it("files documents by month under documents/", () => {
    const at = new Date("2026-10-03T10:00:00Z");
    expect(documentPath(id, "pdf", at)).toBe(`documents/2026/10/${id}.pdf`);
    expect(documentPath(id, "png", at)).toBe(`documents/2026/10/${id}.jpg`);
    expect(isSafeDocumentPath(documentPath(id, "pdf", at))).toBe(true);
  });

  it("refuses any path we didn't make", () => {
    for (const path of [
      `documents/2026/10/../../.env`,
      `2026/10/${id}-card.webp`,
      `documents/2026/10/${id}.html`,
      `/etc/passwd`,
    ]) {
      expect(isSafeDocumentPath(path)).toBe(false);
    }
  });
});

describe("small helpers", () => {
  it("knows the document types", () => {
    expect(isDocumentType("id_proof")).toBe(true);
    expect(isDocumentType("passport_scan")).toBe(false);
  });

  it("shows sizes as people read them", () => {
    expect(formatFileSize(380 * 1024)).toBe("380 KB");
    expect(formatFileSize(1.25 * 1024 * 1024)).toBe("1.3 MB");
    expect(formatFileSize(10)).toBe("1 KB");
  });
});
