import { cn } from "@/lib/cn";

/** Up to two initials from a name: "Test Super Admin" → "TS". */
export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "");
  return letters.join("").toUpperCase() || "?";
}

/** A round badge with a person's initials (no photos are stored for staff). */
export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-gold-300 to-gold-500 text-sm font-bold text-navy-950 ring-2 ring-white/20",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
