import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import fontkit from "@pdf-lib/fontkit";
// The font shaper for Indian scripts expects this global (old Babel output).
import "regenerator-runtime/runtime";
import { type PDFFont, PDFDocument, type PDFPage, rgb } from "pdf-lib";

import { amountInWords, formatPaise } from "./invoice-rules";

/**
 * Draws a receipt or tax invoice as a PDF (one A4 page), in English like
 * business papers, with names in any of the site's scripts: Noto Sans for
 * Latin and ₹, and its Devanagari, Bengali and Odia faces for those scripts
 * (assets/fonts, SIL Open Font Licence).
 */

export type InvoiceDocument = {
  kind: "receipt" | "tax_invoice";
  number: string;
  issuedAt: Date;
  orderCode: string;
  paymentId: string | null;
  paidBy: string | null;
  description: string;
  amountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  gstRate: number;
  seller: {
    name: string;
    address: string;
    state: string;
    gstin: string;
    sac: string;
    email: string | null;
    phone: string | null;
  };
  buyer: { name: string; phone: string | null; email: string | null };
  refunds: { amountPaise: number; at: Date; done: boolean }[];
  siteUrl: string;
};

type Fonts = {
  latin: PDFFont;
  bold: PDFFont;
  devanagari: PDFFont;
  bengali: PDFFont;
  odia: PDFFont;
};

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const FONT_FILES = {
  latin: "NotoSans-Regular.ttf",
  bold: "NotoSans-Bold.ttf",
  devanagari: "NotoSansDevanagari-Regular.ttf",
  bengali: "NotoSansBengali-Regular.ttf",
  odia: "NotoSansOriya-Regular.ttf",
} as const;

let fontBytes: Promise<Record<keyof Fonts, Uint8Array>> | null = null;

function loadFontBytes() {
  fontBytes ??= Promise.all(
    Object.entries(FONT_FILES).map(
      async ([key, file]) =>
        [key, await readFile(path.join(FONT_DIR, file))] as const,
    ),
  ).then(
    (pairs) =>
      Object.fromEntries(pairs) as unknown as Record<keyof Fonts, Uint8Array>,
  );
  return fontBytes;
}

type Script = "latin" | "devanagari" | "bengali" | "odia";

function scriptOf(char: string): Script | null {
  const code = char.codePointAt(0) ?? 0;
  if (code >= 0x0900 && code <= 0x097f) return "devanagari";
  if (code >= 0x0980 && code <= 0x09ff) return "bengali";
  if (code >= 0x0b00 && code <= 0x0b7f) return "odia";
  // Joiners and spaces belong to whatever run they are in.
  if (code === 0x200c || code === 0x200d || char === " ") return null;
  return "latin";
}

/** Splits text into runs of one script, so each is drawn with its font. */
function runs(text: string): { script: Script; text: string }[] {
  const out: { script: Script; text: string }[] = [];
  for (const char of text) {
    const script = scriptOf(char) ?? out.at(-1)?.script ?? "latin";
    const last = out.at(-1);
    if (last && last.script === script) last.text += char;
    else out.push({ script, text: char });
  }
  return out;
}

const INK = rgb(0.07, 0.11, 0.2);
const MUTED = rgb(0.38, 0.42, 0.5);
const LINE = rgb(0.85, 0.87, 0.9);
const BRAND = rgb(0.06, 0.24, 0.55);
const TINT = rgb(0.95, 0.96, 0.98);

class Writer {
  constructor(
    readonly page: PDFPage,
    readonly fonts: Fonts,
  ) {}

  private font(script: Script, bold: boolean): PDFFont {
    if (script === "latin") return bold ? this.fonts.bold : this.fonts.latin;
    return this.fonts[script];
  }

  width(text: string, size: number, bold = false): number {
    return runs(text).reduce(
      (sum, run) =>
        sum + this.font(run.script, bold).widthOfTextAtSize(run.text, size),
      0,
    );
  }

  text(
    text: string,
    x: number,
    y: number,
    options: {
      size?: number;
      bold?: boolean;
      color?: ReturnType<typeof rgb>;
      align?: "left" | "right";
    } = {},
  ) {
    const size = options.size ?? 10;
    const bold = options.bold ?? false;
    let left = options.align === "right" ? x - this.width(text, size, bold) : x;
    for (const run of runs(text)) {
      const font = this.font(run.script, bold);
      this.page.drawText(run.text, {
        x: left,
        y,
        size,
        font,
        color: options.color ?? INK,
      });
      left += font.widthOfTextAtSize(run.text, size);
    }
  }

  /** Word-wrapped lines that fit `maxWidth`. */
  wrap(text: string, size: number, maxWidth: number, bold = false): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.width(next, size, bold) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  line(x1: number, y: number, x2: number) {
    this.page.drawLine({
      start: { x: x1, y },
      end: { x: x2, y },
      thickness: 0.75,
      color: LINE,
    });
  }
}

const day = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

export async function renderInvoicePdf(
  doc: InvoiceDocument,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const bytes = await loadFontBytes();
  const fonts = Object.fromEntries(
    await Promise.all(
      (Object.keys(FONT_FILES) as (keyof Fonts)[]).map(
        async (key) =>
          [key, await pdf.embedFont(bytes[key], { subset: true })] as const,
      ),
    ),
  ) as Fonts;

  const title = doc.kind === "tax_invoice" ? "Tax Invoice" : "Payment Receipt";
  pdf.setTitle(`${title} ${doc.number}`);
  pdf.setAuthor(doc.seller.name);
  pdf.setCreator("College Suggester");
  pdf.setCreationDate(doc.issuedAt);

  const page = pdf.addPage([595.28, 841.89]);
  const w = new Writer(page, fonts);
  const left = 48;
  const right = 595.28 - 48;
  let y = 841.89 - 56;

  // The business, and the document's name.
  w.text(doc.seller.name, left, y, { size: 16, bold: true, color: BRAND });
  w.text(title, right, y, { size: 16, bold: true, align: "right" });
  y -= 18;
  const sellerLines = [
    ...w.wrap(doc.seller.address, 9, 300),
    doc.seller.state && doc.kind === "tax_invoice"
      ? `State: ${doc.seller.state}`
      : "",
    doc.seller.gstin ? `GSTIN: ${doc.seller.gstin}` : "",
    [doc.seller.phone, doc.seller.email].filter(Boolean).join("  ·  "),
  ].filter(Boolean);
  const metaLines: [string, string][] = [
    [doc.kind === "tax_invoice" ? "Invoice no." : "Receipt no.", doc.number],
    ["Date", day.format(doc.issuedAt)],
    ["Order ID", doc.orderCode],
    ...(doc.paymentId
      ? ([["Payment ID", doc.paymentId]] as [string, string][])
      : []),
    ...(doc.paidBy ? ([["Paid by", doc.paidBy]] as [string, string][]) : []),
  ];
  let sellerY = y;
  for (const line of sellerLines) {
    w.text(line, left, sellerY, { size: 9, color: MUTED });
    sellerY -= 13;
  }
  let metaY = y;
  for (const [label, value] of metaLines) {
    w.text(label, right - 150, metaY, { size: 9, color: MUTED });
    w.text(value, right, metaY, { size: 9, align: "right" });
    metaY -= 13;
  }
  y = Math.min(sellerY, metaY) - 14;
  w.line(left, y, right);
  y -= 22;

  // Who paid.
  w.text(doc.kind === "tax_invoice" ? "Billed to" : "Received from", left, y, {
    size: 9,
    color: MUTED,
  });
  if (doc.kind === "tax_invoice" && doc.seller.state) {
    w.text("Place of supply", right, y, {
      size: 9,
      color: MUTED,
      align: "right",
    });
  }
  y -= 14;
  w.text(doc.buyer.name, left, y, { size: 11, bold: true });
  if (doc.kind === "tax_invoice" && doc.seller.state) {
    w.text(doc.seller.state, right, y, { size: 10, align: "right" });
  }
  for (const line of [doc.buyer.phone, doc.buyer.email].filter(
    (line): line is string => Boolean(line),
  )) {
    y -= 13;
    w.text(line, left, y, { size: 9, color: MUTED });
  }
  y -= 28;

  // The line bought.
  const tax = doc.kind === "tax_invoice";
  const sacX = right - 150;
  page.drawRectangle({
    x: left,
    y: y - 6,
    width: right - left,
    height: 22,
    color: TINT,
  });
  w.text("Description", left + 8, y, { size: 9, bold: true });
  if (tax) w.text("SAC", sacX, y, { size: 9, bold: true });
  w.text(tax ? "Taxable value" : "Amount", right - 8, y, {
    size: 9,
    bold: true,
    align: "right",
  });
  y -= 24;
  const descLines = w.wrap(doc.description, 10, tax ? sacX - left - 24 : 360);
  descLines.forEach((line, index) => {
    w.text(line, left + 8, y - index * 14, { size: 10 });
  });
  if (tax) w.text(doc.seller.sac, sacX, y, { size: 10 });
  w.text(formatPaise(tax ? doc.taxablePaise : doc.amountPaise), right - 8, y, {
    size: 10,
    align: "right",
  });
  y -= descLines.length * 14 + 8;
  w.line(left, y, right);
  y -= 18;

  // Totals.
  const half = doc.gstRate / 2;
  const totals: [string, string][] = tax
    ? [
        ["Taxable value", formatPaise(doc.taxablePaise)],
        [`CGST @ ${half}%`, formatPaise(doc.cgstPaise)],
        [`SGST @ ${half}%`, formatPaise(doc.sgstPaise)],
      ]
    : [];
  for (const [label, value] of totals) {
    w.text(label, right - 170, y, { size: 10, color: MUTED });
    w.text(value, right - 8, y, { size: 10, align: "right" });
    y -= 16;
  }
  w.text(tax ? "Total (GST included)" : "Total paid", right - 170, y, {
    size: 11,
    bold: true,
  });
  w.text(formatPaise(doc.amountPaise), right - 8, y, {
    size: 11,
    bold: true,
    align: "right",
  });
  y -= 22;
  for (const line of w.wrap(amountInWords(doc.amountPaise), 9, right - left)) {
    w.text(line, left, y, { size: 9, color: MUTED });
    y -= 13;
  }

  // Money given back since.
  if (doc.refunds.length > 0) {
    y -= 16;
    w.text("Refunds", left, y, { size: 10, bold: true });
    y -= 15;
    for (const refund of doc.refunds) {
      w.text(
        `${formatPaise(refund.amountPaise)} ${refund.done ? "refunded" : "refund in progress"}, ${day.format(refund.at)}`,
        left,
        y,
        { size: 9 },
      );
      y -= 13;
    }
  }

  // Footer.
  w.line(left, 72, right);
  w.text(
    "This is a computer-generated document and needs no signature.",
    left,
    56,
    { size: 8, color: MUTED },
  );
  w.text(doc.siteUrl.replace(/^https?:\/\//, ""), right, 56, {
    size: 8,
    color: MUTED,
    align: "right",
  });

  return pdf.save();
}
