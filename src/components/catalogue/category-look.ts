import {
  Briefcase,
  ChefHat,
  Cpu,
  GraduationCap,
  type LucideIcon,
  Monitor,
  Palette,
  Scale,
  Sprout,
  Stethoscope,
} from "lucide-react";

/**
 * An icon and tile colour for each field of study (the client's course
 * categories), used wherever categories are listed so they look the same.
 * A field added later in the admin gets the graduation cap.
 */
const LOOKS: Record<string, { icon: LucideIcon; tile: string }> = {
  engineering: { icon: Cpu, tile: "bg-primary-100 text-primary-700" },
  management: { icon: Briefcase, tile: "bg-amber-100 text-amber-800" },
  "computer-applications": {
    icon: Monitor,
    tile: "bg-indigo-100 text-indigo-800",
  },
  medical: { icon: Stethoscope, tile: "bg-red-100 text-red-700" },
  law: { icon: Scale, tile: "bg-violet-100 text-violet-700" },
  design: { icon: Palette, tile: "bg-orange-100 text-orange-700" },
  "hotel-management": { icon: ChefHat, tile: "bg-sky-100 text-sky-800" },
  agriculture: { icon: Sprout, tile: "bg-green-100 text-green-800" },
};

export function categoryLook(slug: string): {
  icon: LucideIcon;
  tile: string;
} {
  return (
    LOOKS[slug] ?? {
      icon: GraduationCap,
      tile: "bg-primary-100 text-primary-700",
    }
  );
}
