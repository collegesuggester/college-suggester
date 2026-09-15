import type { UniversityType } from "@/generated/prisma/enums";

/**
 * "University Type" wording used in the University Data Template dropdown
 * (tools/build_university_template.py) -> database value. Used by the seed
 * and the Excel importer.
 */
export const UNIVERSITY_TYPE_BY_LABEL = {
  "Private University": "private",
  "Deemed-to-be University": "deemed",
  "State Public University": "state_public",
  "Central University": "central",
  "Institute of National Importance": "ini",
  "Autonomous College": "autonomous_college",
  "Affiliated College": "affiliated_college",
  "Standalone Institute": "standalone",
} as const satisfies Record<string, UniversityType>;

export function universityTypeFromLabel(label: string): UniversityType {
  const type = (UNIVERSITY_TYPE_BY_LABEL as Record<string, UniversityType>)[
    label.trim()
  ];
  if (!type) {
    throw new Error(`Unknown university type: "${label}"`);
  }
  return type;
}
