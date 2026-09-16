import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";

/**
 * The brand name, set in the heading font. A text wordmark on purpose: the
 * client's logo files are still outstanding (docs/02 §4 question 9), and a
 * placeholder image would ship a fake logo. Swapping in the real SVG later
 * only touches this file.
 *
 * The name itself is never translated (messages/README.md).
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-heading text-lg leading-tight font-bold tracking-tight",
        className,
      )}
    >
      {siteConfig.name}
    </span>
  );
}
