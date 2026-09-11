import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Join class names and resolve Tailwind conflicts (the last one wins),
 * e.g. cn("px-2", isWide && "px-6") -> "px-6".
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
