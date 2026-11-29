/**
 * The tinted colour sets used for icons across the admin and partner panels.
 * Only brand colours that exist in globals.css; whole class names, written
 * out, so Tailwind can find them. An icon's colour helps people find their
 * way: it never carries meaning on its own (the label does).
 */
export const TONES = {
  blue: "bg-primary-50 text-primary-700 ring-primary-100",
  sky: "bg-sky-50 text-sky-800 ring-sky-100",
  indigo: "bg-indigo-50 text-indigo-800 ring-indigo-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
  green: "bg-green-50 text-green-700 ring-green-100",
  orange: "bg-orange-50 text-orange-700 ring-orange-100",
  amber: "bg-amber-50 text-amber-800 ring-amber-100",
} as const;

export type Tone = keyof typeof TONES;
