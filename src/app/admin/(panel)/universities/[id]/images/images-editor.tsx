"use client";

import { useActionState, useRef, useState } from "react";

import {
  keepValuesOnSubmit,
  useResetAfterSuccess,
} from "@/components/forms/keep-values-on-submit";
import { MediaImage } from "@/components/media/media-image";
import { Button } from "@/components/ui/button";
import type { AdminImage } from "@/lib/catalogue/admin-university-images";
import {
  deleteUniversityPhoto,
  type ImageState,
  moveUniversityPhoto,
  removeUniversityLogo,
  updateUniversityPhoto,
  uploadUniversityImage,
} from "@/lib/catalogue/university-image-actions";
import {
  ACCEPT_ATTRIBUTE,
  IMAGE_KIND_LABELS,
  MAX_PHOTOS_PER_UNIVERSITY,
  UNIVERSITY_IMAGE_KINDS,
} from "@/lib/media/image-rules";

import { inputClasses } from "../../../form-parts";

function Message({ state }: { state: ImageState }) {
  if (state.status === "error") {
    return (
      <p role="alert" className="text-sm text-red-700">
        {state.message}
      </p>
    );
  }
  if (state.status === "saved") {
    return (
      <p role="status" className="text-sm text-green-800">
        {state.message}
      </p>
    );
  }
  return null;
}

const labelClasses = "block text-sm font-medium text-gray-700";
const fileClasses =
  "mt-1 block w-full text-sm text-gray-700 file:me-3 file:min-h-11 file:rounded-md file:border-0 file:bg-primary-50 file:px-4 file:font-semibold file:text-primary-700 hover:file:bg-primary-100";

/** Upload a logo (kind "logo") or a photo, with what it shows. */
function UploadForm({
  universityId,
  logo,
  disabled = false,
}: {
  universityId: string;
  logo: boolean;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState<ImageState, FormData>(
    uploadUniversityImage,
    { status: "idle" },
  );
  const formRef = useRef<HTMLFormElement>(null);
  useResetAfterSuccess(formRef, state, (result) => result.status === "saved");
  const prefix = logo ? "logo" : "photo";

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={keepValuesOnSubmit(formAction)}
      className="grid gap-3 sm:grid-cols-2"
    >
      <input type="hidden" name="universityId" value={universityId} />
      {logo && <input type="hidden" name="kind" value="logo" />}

      <div className="sm:col-span-2">
        <label htmlFor={`${prefix}-file`} className={labelClasses}>
          {logo ? "Logo file" : "Photo file"}
        </label>
        <p id={`${prefix}-file-hint`} className="text-xs text-gray-500">
          JPEG, PNG or WebP, up to 5 MB.{" "}
          {logo
            ? "A square logo on a plain background looks best."
            : "At least 600 pixels wide. Only photos the client may use."}
        </p>
        <input
          id={`${prefix}-file`}
          name="file"
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          aria-describedby={`${prefix}-file-hint`}
          disabled={disabled}
          className={fileClasses}
        />
      </div>

      {!logo && (
        <div>
          <label htmlFor="photo-kind" className={labelClasses}>
            It shows
          </label>
          <select
            id="photo-kind"
            name="kind"
            defaultValue="campus"
            disabled={disabled}
            className={inputClasses}
          >
            {UNIVERSITY_IMAGE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {IMAGE_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className={logo ? "sm:col-span-2" : undefined}>
        <label htmlFor={`${prefix}-alt`} className={labelClasses}>
          {logo ? "Description (optional)" : "Description"}
        </label>
        <input
          id={`${prefix}-alt`}
          name="alt"
          type="text"
          maxLength={150}
          placeholder={logo ? "" : "For example “Main library”"}
          disabled={disabled}
          className={inputClasses}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={pending} disabled={disabled}>
          {logo ? "Upload logo" : "Upload photo"}
        </Button>
        <Message state={state} />
      </div>
    </form>
  );
}

function RemoveLogo({ universityId }: { universityId: string }) {
  const [asking, setAsking] = useState(false);
  const [state, formAction, pending] = useActionState<ImageState, FormData>(
    removeUniversityLogo,
    { status: "idle" },
  );
  if (!asking) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setAsking(true)}
      >
        Remove logo
      </Button>
    );
  }
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="universityId" value={universityId} />
      <span className="text-sm text-gray-700">Remove the logo?</span>
      <Button type="submit" variant="danger" size="sm" loading={pending}>
        Yes, remove
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setAsking(false)}
      >
        Cancel
      </Button>
      <Message state={state} />
    </form>
  );
}

function PhotoCard({
  universityId,
  photo,
  first,
  last,
}: {
  universityId: string;
  photo: AdminImage;
  first: boolean;
  last: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [saveState, saveAction, saving] = useActionState<ImageState, FormData>(
    updateUniversityPhoto,
    { status: "idle" },
  );
  const [, moveAction, moving] = useActionState<ImageState, FormData>(
    moveUniversityPhoto,
    { status: "idle" },
  );
  const [deleteState, deleteAction, deleting] = useActionState<
    ImageState,
    FormData
  >(deleteUniversityPhoto, { status: "idle" });
  const ids = (
    <>
      <input type="hidden" name="universityId" value={universityId} />
      <input type="hidden" name="id" value={photo.id} />
    </>
  );

  return (
    <li className="grid gap-3 rounded-lg border border-gray-200 bg-white p-3">
      <MediaImage
        variants={photo.variants}
        alt={photo.alt}
        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
        className="aspect-video w-full rounded-md bg-gray-100 object-cover"
      />

      <form
        action={saveAction}
        onSubmit={keepValuesOnSubmit(saveAction)}
        className="grid gap-2"
      >
        {ids}
        <label className={labelClasses} htmlFor={`alt-${photo.id}`}>
          Description
        </label>
        <input
          id={`alt-${photo.id}`}
          name="alt"
          type="text"
          maxLength={150}
          defaultValue={photo.alt}
          className={inputClasses}
        />
        <label className={labelClasses} htmlFor={`kind-${photo.id}`}>
          It shows
        </label>
        <select
          id={`kind-${photo.id}`}
          name="kind"
          defaultValue={photo.kind}
          className={inputClasses}
        >
          {UNIVERSITY_IMAGE_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {IMAGE_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" loading={saving}>
            Save
          </Button>
          <Message state={saveState} />
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-1 border-t border-gray-100 pt-2">
        <form action={moveAction} className="flex gap-1">
          {ids}
          <Button
            type="submit"
            name="direction"
            value="up"
            variant="ghost"
            size="sm"
            disabled={first || moving}
            aria-label={`Move “${photo.alt}” earlier`}
          >
            ←
          </Button>
          <Button
            type="submit"
            name="direction"
            value="down"
            variant="ghost"
            size="sm"
            disabled={last || moving}
            aria-label={`Move “${photo.alt}” later`}
          >
            →
          </Button>
        </form>

        {asking ? (
          <form
            action={deleteAction}
            className="flex flex-wrap items-center gap-2"
          >
            {ids}
            <span className="text-sm text-gray-700">Delete this photo?</span>
            <Button type="submit" variant="danger" size="sm" loading={deleting}>
              Yes, delete
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setAsking(false)}
            >
              Cancel
            </Button>
            <Message state={deleteState} />
          </form>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAsking(true)}
          >
            Delete
          </Button>
        )}
      </div>
    </li>
  );
}

/** The logo, then the photos in the order the website shows them. */
export function ImagesEditor({
  universityId,
  universityName,
  logo,
  photos,
}: {
  universityId: string;
  universityName: string;
  logo: AdminImage | null;
  photos: AdminImage[];
}) {
  const full = photos.length >= MAX_PHOTOS_PER_UNIVERSITY;

  return (
    <div className="grid gap-6">
      <section
        aria-labelledby="logo-heading"
        className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5 md:grid-cols-[10rem_1fr]"
      >
        <div>
          <h3 id="logo-heading" className="font-heading font-semibold text-ink">
            Logo
          </h3>
          <div className="mt-2 flex aspect-square w-32 items-center justify-center rounded-lg border border-gray-200 bg-white p-2">
            {logo ? (
              <MediaImage
                variants={logo.variants}
                alt={`${universityName} logo`}
                sizes="128px"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="text-center text-xs text-gray-500">
                No logo yet
              </span>
            )}
          </div>
          {logo && (
            <div className="mt-2">
              <RemoveLogo universityId={universityId} />
            </div>
          )}
        </div>
        <UploadForm universityId={universityId} logo />
      </section>

      <section aria-labelledby="photos-heading" className="grid gap-4">
        <div>
          <h3
            id="photos-heading"
            className="font-heading font-semibold text-ink"
          >
            Photos ({photos.length} of {MAX_PHOTOS_PER_UNIVERSITY})
          </h3>
          <p className="text-sm text-gray-600">
            The first photo is the one shown on cards in search results.
          </p>
        </div>

        {photos.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo, index) => (
              <PhotoCard
                key={photo.id}
                universityId={universityId}
                photo={photo}
                first={index === 0}
                last={index === photos.length - 1}
              />
            ))}
          </ul>
        )}

        <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
          <h4 className="mb-3 font-semibold text-ink">Add a photo</h4>
          {full && (
            <p className="mb-3 text-sm text-amber-800">
              This university has {MAX_PHOTOS_PER_UNIVERSITY} photos. Delete one
              to add another.
            </p>
          )}
          <UploadForm
            universityId={universityId}
            logo={false}
            disabled={full}
          />
        </div>
      </section>
    </div>
  );
}
