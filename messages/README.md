# Translation messages

Fixed website text (buttons, labels, messages) for each language. Admin-managed content (universities, courses, FAQs…) is translated in the admin panel instead.

| File      | Language | Status                                              |
| --------- | -------- | --------------------------------------------------- |
| `en.json` | English  | Source text                                         |
| `hi.json` | Hindi    | ⚠️ Machine-drafted placeholder: needs native review |
| `bn.json` | Bengali  | ⚠️ Machine-drafted placeholder: needs native review |
| `or.json` | Odia     | ⚠️ Machine-drafted placeholder: needs native review |

Rules:

- **Every file must have exactly the same keys as `en.json`.** A unit test (`src/i18n/messages.test.ts`) fails the build if a key is missing, extra or empty.
- The brand name **College Suggester** is never translated.
- Add new text to `en.json` first, then to the other three files.
