import Image from "next/image";

import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";

/**
 * The brand name, set in the heading font.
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

/**
 * The client's logo (public/brand/logo.png, an optimised copy; the original
 * master is docs/brand/logo-original.png). Sized by height so it stays crisp
 * in the header; the alt text is the brand name.
 */
export function LogoImage({
  className,
  priority = true,
}: {
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src="/brand/logo.png"
      alt={siteConfig.name}
      width={480}
      height={309}
      priority={priority}
      className={cn("h-11 w-auto sm:h-14", className)}
    />
  );
}
