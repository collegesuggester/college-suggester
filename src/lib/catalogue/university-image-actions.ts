"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { requireContentEditor } from "@/lib/auth/require-content-editor";
import { db } from "@/lib/db";

import { logUniversityPart } from "./log-university-part";
import {
  type ImageKind,
  imageProblem,
  MAX_PHOTOS_PER_UNIVERSITY,
  mediaFilePath,
  readVariants,
  type StoredVariants,
  UNIVERSITY_IMAGE_KINDS,
} from "@/lib/media/image-rules";
import { makeVariants, readImage } from "@/lib/media/process-image";
import { removeMediaFiles, saveMediaFile } from "@/lib/media/storage";

import { moveInOrder } from "./university-extras-schema";

/**
 * A university's logo and photos (ADM-02 "Images", docs/05 §6).
 *
 * The order of work keeps disk and database in step: files are written
 * first; if the database save then fails they are removed; an old logo's
 * files go only after the new one is saved. So no page ever points at a
 * missing file, and no file is left behind that nothing uses.
 */

export type ImageState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string };

const NOT_ALLOWED: ImageState = {
  status: "error",
  message: "You can't edit universities.",
};
const GONE: ImageState = {
  status: "error",
  message: "That image no longer exists. Reload the page.",
};

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function refresh(universityId: string) {
  revalidatePath(`/admin/universities/${universityId}/images`);
  revalidatePath(`/admin/universities/${universityId}`, "layout");
}

function filesOf(variants: StoredVariants): string[] {
  return Object.values(variants).map((variant) => variant.path);
}

/** Describes the picture for people who can't see it (docs/05 accessibility). */
function altProblem(alt: string, kind: ImageKind): string | null {
  if (alt.length > 150) return "The description can be at most 150 characters.";
  if (kind !== "logo" && alt.length < 3) {
    return "Describe the photo in a few words, for example “Main library”.";
  }
  return null;
}

export async function uploadUniversityImage(
  _previous: ImageState,
  formData: FormData,
): Promise<ImageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const kindValue = text(formData, "kind");
  const kind: ImageKind | null =
    kindValue === "logo" ||
    (UNIVERSITY_IMAGE_KINDS as readonly string[]).includes(kindValue)
      ? (kindValue as ImageKind)
      : null;
  if (!kind)
    return { status: "error", message: "Choose what the photo shows." };

  const university = await db.university.findUnique({
    where: { id: universityId },
    select: {
      id: true,
      name: true,
      logo: { select: { id: true, variants: true } },
      _count: { select: { images: true } },
    },
  });
  if (!university) return GONE;

  if (
    kind !== "logo" &&
    university._count.images >= MAX_PHOTOS_PER_UNIVERSITY
  ) {
    return {
      status: "error",
      message: `A university can have ${MAX_PHOTOS_PER_UNIVERSITY} photos. Delete one first.`,
    };
  }

  const alt = text(formData, "alt");
  const badAlt = altProblem(alt, kind);
  if (badAlt) return { status: "error", message: badAlt };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Choose an image to upload." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const problem = imageProblem(await readImage(buffer), kind);
  if (problem) return { status: "error", message: problem };

  const id = randomUUID();
  const made = await makeVariants(buffer, kind);
  const now = new Date();
  const variants: StoredVariants = {};
  for (const variant of made) {
    const filePath = mediaFilePath(id, variant.variant, now);
    await saveMediaFile(filePath, variant.data);
    variants[variant.variant] = { path: filePath, width: variant.width };
  }
  const full = made.find((variant) => variant.variant === "full")!;

  try {
    await db.$transaction(async (tx) => {
      await tx.media.create({
        data: {
          id,
          kind,
          filePath: variants.full!.path,
          mime: "image/webp",
          sizeBytes: full.data.byteLength,
          width: full.width,
          height: full.height,
          variants,
          altI18n: { en: alt || `${university.name} logo` },
        },
      });

      if (kind === "logo") {
        await tx.university.update({
          where: { id: universityId },
          data: { logoMediaId: id },
        });
        if (university.logo) {
          await tx.media.delete({ where: { id: university.logo.id } });
        }
      } else {
        const last = await tx.universityImage.aggregate({
          where: { universityId },
          _max: { sortOrder: true },
        });
        await tx.universityImage.create({
          data: {
            universityId,
            mediaId: id,
            sortOrder: (last._max.sortOrder ?? -1) + 1,
          },
        });
      }
    });
  } catch (error) {
    await removeMediaFiles(filesOf(variants));
    throw error;
  }

  if (kind === "logo" && university.logo) {
    await removeMediaFiles(filesOf(readVariants(university.logo.variants)));
  }

  refresh(universityId);
  await logUniversityPart(
    universityId,
    kind === "logo" ? "university_logo.upload" : "university_photo.upload",
    kind === "logo" ? "Uploaded a logo" : "Added a photo",
  );
  return {
    status: "saved",
    message: kind === "logo" ? "Logo saved." : "Photo added.",
  };
}

export async function removeUniversityLogo(
  _previous: ImageState,
  formData: FormData,
): Promise<ImageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const university = await db.university.findUnique({
    where: { id: universityId },
    select: { logo: { select: { id: true, variants: true } } },
  });
  if (!university?.logo) return GONE;
  const logo = university.logo;

  await db.$transaction([
    db.university.update({
      where: { id: universityId },
      data: { logoMediaId: null },
    }),
    db.media.delete({ where: { id: logo.id } }),
  ]);
  await removeMediaFiles(filesOf(readVariants(logo.variants)));

  refresh(universityId);
  await logUniversityPart(
    universityId,
    "university_logo.remove",
    "Removed the logo",
  );
  return { status: "saved", message: "Logo removed." };
}

export async function deleteUniversityPhoto(
  _previous: ImageState,
  formData: FormData,
): Promise<ImageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const mediaId = text(formData, "id");
  const link = await db.universityImage.findUnique({
    where: { universityId_mediaId: { universityId, mediaId } },
    select: { media: { select: { variants: true } } },
  });
  if (!link) return GONE;

  await db.$transaction([
    db.universityImage.delete({
      where: { universityId_mediaId: { universityId, mediaId } },
    }),
    db.media.delete({ where: { id: mediaId } }),
  ]);
  await removeMediaFiles(filesOf(readVariants(link.media.variants)));

  refresh(universityId);
  await logUniversityPart(
    universityId,
    "university_photo.delete",
    "Deleted a photo",
  );
  return { status: "saved", message: "Photo deleted." };
}

export async function updateUniversityPhoto(
  _previous: ImageState,
  formData: FormData,
): Promise<ImageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const mediaId = text(formData, "id");
  const alt = text(formData, "alt");
  const kind = text(formData, "kind");
  if (!(UNIVERSITY_IMAGE_KINDS as readonly string[]).includes(kind)) {
    return { status: "error", message: "Choose what the photo shows." };
  }
  const badAlt = altProblem(alt, kind as ImageKind);
  if (badAlt) return { status: "error", message: badAlt };

  const link = await db.universityImage.findUnique({
    where: { universityId_mediaId: { universityId, mediaId } },
    select: { mediaId: true },
  });
  if (!link) return GONE;

  await db.media.update({
    where: { id: mediaId },
    data: { altI18n: { en: alt }, kind: kind as ImageKind },
  });
  refresh(universityId);
  await logUniversityPart(
    universityId,
    "university_photo.update",
    "Edited a photo's caption or type",
  );
  return { status: "saved", message: "Saved." };
}

export async function moveUniversityPhoto(
  _previous: ImageState,
  formData: FormData,
): Promise<ImageState> {
  if (!(await requireContentEditor())) return NOT_ALLOWED;

  const universityId = text(formData, "universityId");
  const mediaId = text(formData, "id");
  const direction = text(formData, "direction");
  if (direction !== "up" && direction !== "down") return GONE;

  const rows = await db.universityImage.findMany({
    where: { universityId },
    orderBy: [{ sortOrder: "asc" }, { mediaId: "asc" }],
    select: { mediaId: true },
  });
  const ids = rows.map((row) => row.mediaId);
  if (!ids.includes(mediaId)) return GONE;

  const order = moveInOrder(ids, mediaId, direction);
  await db.$transaction(
    order.map((id, index) =>
      db.universityImage.update({
        where: { universityId_mediaId: { universityId, mediaId: id } },
        data: { sortOrder: index },
      }),
    ),
  );
  refresh(universityId);
  await logUniversityPart(
    universityId,
    "university_photo.move",
    "Moved a photo",
  );
  return { status: "saved", message: "Moved." };
}
