import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";
import {
  readVariants,
  type StoredVariants,
  type UniversityImageKind,
} from "@/lib/media/image-rules";

import { localizedName } from "./format";

export type AdminImage = {
  id: string;
  kind: UniversityImageKind;
  alt: string;
  variants: StoredVariants;
  width: number | null;
  height: number | null;
};

function toImage(media: {
  id: string;
  kind: string;
  altI18n: unknown;
  variants: unknown;
  width: number | null;
  height: number | null;
}): AdminImage {
  return {
    id: media.id,
    kind: (media.kind === "logo" ? "other" : media.kind) as UniversityImageKind,
    alt: localizedName(media.altI18n, "en"),
    variants: readVariants(media.variants),
    width: media.width,
    height: media.height,
  };
}

const mediaSelect = {
  id: true,
  kind: true,
  altI18n: true,
  variants: true,
  width: true,
  height: true,
} as const;

/** A university's logo and photos, in the order the website shows them. */
export const getUniversityImagesForAdmin = cache(
  async (
    universityId: string,
  ): Promise<{ logo: AdminImage | null; photos: AdminImage[] }> => {
    const university = await db.university.findUnique({
      where: { id: universityId },
      select: {
        logo: { select: mediaSelect },
        images: {
          orderBy: [{ sortOrder: "asc" }, { mediaId: "asc" }],
          select: { media: { select: mediaSelect } },
        },
      },
    });
    return {
      logo: university?.logo ? toImage(university.logo) : null,
      photos: university?.images.map((image) => toImage(image.media)) ?? [],
    };
  },
);
