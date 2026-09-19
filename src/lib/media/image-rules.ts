/**
 * What an uploaded image may be, and what we make from it (docs/05 §6).
 *
 * Every upload is re-encoded to WebP in three widths — thumbnail, card and
 * full — so pages load quickly on a phone and no original file (with its
 * camera and location data) is ever served. Pure, so every rule is tested;
 * process-image.ts does the pixel work, storage.ts the disk.
 */

export const UNIVERSITY_IMAGE_KINDS = [
  "campus",
  "hostel",
  "lab",
  "other",
] as const;
export type UniversityImageKind = (typeof UNIVERSITY_IMAGE_KINDS)[number];
export type ImageKind = "logo" | UniversityImageKind;

export const IMAGE_KIND_LABELS: Record<UniversityImageKind, string> = {
  campus: "Campus",
  hostel: "Hostel",
  lab: "Labs and classrooms",
  other: "Other",
};

/** A photo straight off a phone is 2–5 MB; bigger is a scan or a mistake. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Caps decoding work, so a tiny file claiming huge dimensions can't. */
export const MAX_INPUT_PIXELS = 40_000_000;

/** What sharp reports for the formats we take. SVG never: it can hold script. */
export const ACCEPTED_FORMATS = ["jpeg", "png", "webp"] as const;

/** For the file picker. The server checks the bytes, not this. */
export const ACCEPT_ATTRIBUTE = "image/jpeg,image/png,image/webp";

export const MAX_PHOTOS_PER_UNIVERSITY = 20;

export const VARIANTS = ["thumbnail", "card", "full"] as const;
export type Variant = (typeof VARIANTS)[number];

/**
 * Widths of each variant. Logos are shown small in a white square, so they
 * stay small; photos fill a 16:9 card or the page. Never enlarged.
 */
export const VARIANT_WIDTHS: Record<
  "logo" | "photo",
  Record<Variant, number>
> = {
  logo: { thumbnail: 128, card: 256, full: 512 },
  photo: { thumbnail: 400, card: 800, full: 1600 },
};

/** The smallest source that still looks sharp in its place. */
const MIN_WIDTH: Record<"logo" | "photo", number> = { logo: 100, photo: 600 };

export function variantFamily(kind: ImageKind): "logo" | "photo" {
  return kind === "logo" ? "logo" : "photo";
}

export type SourceImage = {
  bytes: number;
  /** As sharp reads it from the file's own bytes, never the file name. */
  format: string | undefined;
  width: number | undefined;
  height: number | undefined;
};

/**
 * Why an upload can't be used, in words an editor can act on — or null.
 * Checked on what the file actually is, not what its name claims.
 */
export function imageProblem(
  image: SourceImage,
  kind: ImageKind,
): string | null {
  if (image.bytes === 0) return "Choose an image to upload.";
  if (image.bytes > MAX_UPLOAD_BYTES) {
    return "That image is larger than 5 MB. Save it smaller and try again.";
  }
  if (
    !image.format ||
    !(ACCEPTED_FORMATS as readonly string[]).includes(image.format)
  ) {
    return "Upload a JPEG, PNG or WebP image.";
  }
  if (!image.width || !image.height) return "That image couldn't be read.";
  if (image.width * image.height > MAX_INPUT_PIXELS) {
    return "That image is too large in pixels. Save it smaller and try again.";
  }
  const family = variantFamily(kind);
  if (image.width < MIN_WIDTH[family]) {
    return family === "logo"
      ? "That logo is too small. Use one at least 100 pixels wide."
      : "That photo is too small. Use one at least 600 pixels wide.";
  }
  return null;
}

/** "2026/09/0196…-card.webp" — dated folders, a random name, never the upload's. */
export function mediaFilePath(
  id: string,
  variant: Variant,
  now = new Date(),
): string {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}/${month}/${id}-${variant}.webp`;
}

/** The public address of a stored file. */
export function mediaUrl(filePath: string): string {
  return `/media/${filePath}`;
}

const SAFE_MEDIA_PATH =
  /^\d{4}\/\d{2}\/[0-9a-f-]{36}-(?:thumbnail|card|full)\.webp$/;

/**
 * Whether a requested path is one we could have written. The file route
 * refuses anything else, so ".." or an absolute path can never reach a file
 * outside the uploads folder.
 */
export function isSafeMediaPath(path: string): boolean {
  return SAFE_MEDIA_PATH.test(path);
}

export type StoredVariants = Partial<
  Record<Variant, { path: string; width: number }>
>;

/** srcset for an <img>, from the stored variants, smallest first. */
export function srcSetFor(variants: StoredVariants): string {
  return VARIANTS.flatMap((variant) => {
    const stored = variants[variant];
    return stored ? [`${mediaUrl(stored.path)} ${stored.width}w`] : [];
  }).join(", ");
}

/** Reads the variants column safely: anything malformed is ignored. */
export function readVariants(value: unknown): StoredVariants {
  if (!value || typeof value !== "object") return {};
  const result: StoredVariants = {};
  for (const variant of VARIANTS) {
    const entry = (value as Record<string, unknown>)[variant];
    if (
      entry &&
      typeof entry === "object" &&
      typeof (entry as { path?: unknown }).path === "string" &&
      typeof (entry as { width?: unknown }).width === "number" &&
      isSafeMediaPath((entry as { path: string }).path)
    ) {
      result[variant] = entry as { path: string; width: number };
    }
  }
  return result;
}
