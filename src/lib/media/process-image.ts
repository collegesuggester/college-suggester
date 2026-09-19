import sharp from "sharp";

import {
  type ImageKind,
  MAX_INPUT_PIXELS,
  type SourceImage,
  VARIANT_WIDTHS,
  VARIANTS,
  type Variant,
  variantFamily,
} from "./image-rules";

/**
 * The pixel work for an upload, with sharp.
 *
 * - The file is identified by its own bytes; the name and the browser's
 *   claimed type are ignored.
 * - Phone photos are turned the right way up (EXIF orientation) before the
 *   metadata is dropped, so nothing lands on its side.
 * - The output carries no metadata at all: no camera, no date, no GPS
 *   location of whoever took it. sharp only keeps metadata when asked.
 * - Nothing is enlarged; a small image stays small rather than blurry.
 */

function open(buffer: Buffer) {
  return sharp(buffer, {
    limitInputPixels: MAX_INPUT_PIXELS,
    failOn: "error",
  });
}

/** What the file really is. Anything unreadable comes back without a format. */
export async function readImage(buffer: Buffer): Promise<SourceImage> {
  try {
    const metadata = await open(buffer).metadata();
    // Width and height as the image will be shown, after turning it upright.
    const turned = (metadata.orientation ?? 1) >= 5;
    return {
      bytes: buffer.byteLength,
      format: metadata.format,
      width: turned ? metadata.height : metadata.width,
      height: turned ? metadata.width : metadata.height,
    };
  } catch {
    return {
      bytes: buffer.byteLength,
      format: undefined,
      width: undefined,
      height: undefined,
    };
  }
}

export type MadeVariant = {
  variant: Variant;
  width: number;
  height: number;
  data: Buffer;
};

/** The three WebP files for one upload. Call only after imageProblem() is null. */
export async function makeVariants(
  buffer: Buffer,
  kind: ImageKind,
): Promise<MadeVariant[]> {
  const widths = VARIANT_WIDTHS[variantFamily(kind)];

  return Promise.all(
    VARIANTS.map(async (variant) => {
      const { data, info } = await open(buffer)
        .rotate()
        .resize({
          width: widths[variant],
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 80, alphaQuality: 90, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      return { variant, width: info.width, height: info.height, data };
    }),
  );
}
