import {
  mediaUrl,
  srcSetFor,
  type StoredVariants,
  VARIANTS,
} from "@/lib/media/image-rules";
import { cn } from "@/lib/cn";

/**
 * An uploaded image, in the three sizes made at upload (docs/05 §6).
 *
 * A plain <img>, not next/image, on purpose: the sizes already exist as WebP
 * files, and Next's optimiser would decode and re-encode them again on a
 * one-core server. The browser picks the size it needs from srcset, and
 * loads it lazily unless it is at the top of the page.
 */
export function MediaImage({
  variants,
  alt,
  sizes,
  className,
  priority = false,
}: {
  variants: StoredVariants;
  alt: string;
  /** As for <img sizes>: how wide it shows, e.g. "(min-width: 1024px) 33vw, 100vw". */
  sizes: string;
  className?: string;
  /** At the top of the page: load at once, not when scrolled to. */
  priority?: boolean;
}) {
  const fallback = VARIANTS.map((variant) => variants[variant]).find(Boolean);
  if (!fallback) return null;
  const card = variants.card ?? fallback;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- see above
    <img
      src={mediaUrl(card.path)}
      srcSet={srcSetFor(variants)}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={cn(className)}
    />
  );
}
