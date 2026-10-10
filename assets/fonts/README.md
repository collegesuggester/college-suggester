# Fonts for PDF receipts and invoices

Read at run time by `src/lib/payments/invoice-pdf.ts` (traced into the
build by `outputFileTracingIncludes` in `next.config.ts`).

| File                             | Script                     |
| -------------------------------- | -------------------------- |
| `NotoSans-Regular.ttf`, `-Bold`  | Latin, digits, ₹           |
| `NotoSansDevanagari-Regular.ttf` | Hindi names and plan names |
| `NotoSansBengali-Regular.ttf`    | Bengali                    |
| `NotoSansOriya-Regular.ttf`      | Odia                       |

Source: https://github.com/notofonts/notofonts.github.io (hinted TTF),
downloaded 2026-10-07. Licence: SIL Open Font License 1.1 (`OFL.txt`),
free to embed in documents and ship with the app.
