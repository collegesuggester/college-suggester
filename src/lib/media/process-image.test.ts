// @vitest-environment node
import sharp, { type Sharp } from "sharp";
import { describe, expect, it } from "vitest";

import { makeVariants, readImage } from "./process-image";

/** A plain test picture, made in memory. */
async function picture(
  width: number,
  height: number,
  format: "jpeg" | "png",
  withMetadata?: (image: Sharp) => Sharp,
) {
  let image = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 40, g: 90, b: 200 },
    },
  });
  if (withMetadata) image = withMetadata(image);
  return format === "jpeg" ? image.jpeg().toBuffer() : image.png().toBuffer();
}

describe("readImage", () => {
  it("reads the format from the bytes", async () => {
    const image = await readImage(await picture(1200, 800, "png"));
    expect(image).toMatchObject({ format: "png", width: 1200, height: 800 });
  });

  it("doesn't recognise something that isn't an image", async () => {
    const image = await readImage(Buffer.from("<script>alert(1)</script>"));
    expect(image.format).toBeUndefined();
  });

  it("gives the upright size of a photo taken sideways", async () => {
    const sideways = await picture(1200, 800, "jpeg", (image) =>
      image.withMetadata({ orientation: 6 }),
    );
    const image = await readImage(sideways);
    expect(image).toMatchObject({ width: 800, height: 1200 });
  });
});

describe("makeVariants", () => {
  it("makes three WebP sizes of a photo", async () => {
    const variants = await makeVariants(
      await picture(2400, 1350, "jpeg"),
      "campus",
    );
    expect(variants.map((v) => [v.variant, v.width])).toEqual([
      ["thumbnail", 400],
      ["card", 800],
      ["full", 1600],
    ]);
    for (const variant of variants) {
      expect((await sharp(variant.data).metadata()).format).toBe("webp");
    }
  });

  it("never enlarges a small image", async () => {
    const variants = await makeVariants(
      await picture(700, 400, "png"),
      "campus",
    );
    expect(variants.find((v) => v.variant === "full")?.width).toBe(700);
  });

  it("keeps logos small", async () => {
    const variants = await makeVariants(
      await picture(1000, 1000, "png"),
      "logo",
    );
    expect(variants.map((v) => v.width)).toEqual([128, 256, 512]);
  });

  it("turns a sideways phone photo upright", async () => {
    const sideways = await picture(1200, 800, "jpeg", (image) =>
      image.withMetadata({ orientation: 6 }),
    );
    const full = (await makeVariants(sideways, "campus")).find(
      (v) => v.variant === "full",
    );
    expect(full).toMatchObject({ width: 800, height: 1200 });
  });

  it("drops all metadata: no camera details, no location", async () => {
    const withExif = await picture(1200, 800, "jpeg", (image) =>
      image.withExif({
        IFD0: { Make: "PhoneMaker", Model: "Phone 1", Artist: "Someone" },
      }),
    );
    expect((await sharp(withExif).metadata()).exif).toBeDefined();

    for (const variant of await makeVariants(withExif, "campus")) {
      const metadata = await sharp(variant.data).metadata();
      expect(metadata.exif).toBeUndefined();
      expect(metadata.icc).toBeUndefined();
      expect(metadata.xmp).toBeUndefined();
    }
  });
});
