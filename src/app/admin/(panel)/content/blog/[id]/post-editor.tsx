"use client";

import { useActionState, useId } from "react";

import { RichTextEditor } from "@/components/blog/rich-text-editor";
import { keepValuesOnSubmit } from "@/components/forms/keep-values-on-submit";
import { Button } from "@/components/ui/button";
import {
  type BlogState,
  savePost,
  setPostVisibility,
  uploadCover,
} from "@/lib/blog/blog-actions";
import { MAX_RELATED_UNIVERSITIES } from "@/lib/blog/blog-rules";
import { ACCEPT_ATTRIBUTE } from "@/lib/media/image-rules";

import { Field, inputClasses } from "../../../form-parts";

function Message({ state }: { state: BlogState }) {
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

export type PostDefaults = {
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  body: string;
  authorName: string;
  seoTitle: string;
  seoDescription: string;
  universityIds: string[];
};

/**
 * Writing one article (BLOG-01…04). The words go in a writing editor, not
 * HTML; the address is made from the title if left empty. Saved as it is,
 * published separately.
 */
export function PostEditor({
  id,
  live,
  defaults,
  categories,
  universities,
  coverUrl,
  coverAlt,
}: {
  id: string;
  live: boolean;
  defaults: PostDefaults;
  categories: { id: string; name: string }[];
  universities: { id: string; name: string }[];
  coverUrl: string | null;
  coverAlt: string;
}) {
  const formId = useId();
  const [state, action, pending] = useActionState<BlogState, FormData>(
    savePost,
    { status: "idle" },
  );
  const [visibility, visibilityAction, switching] = useActionState<
    BlogState,
    FormData
  >(setPostVisibility, { status: "idle" });
  const [cover, coverAction, uploading] = useActionState<BlogState, FormData>(
    uploadCover,
    { status: "idle" },
  );
  const errors = state.status === "error" ? (state.errors ?? {}) : {};

  return (
    <div className="grid gap-6">
      {/* keepValuesOnSubmit: without it React resets the form after each
          save, and the next save would quietly drop the category and the
          chosen universities. */}
      <form
        action={action}
        onSubmit={keepValuesOnSubmit(action)}
        noValidate
        className="grid gap-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
      >
        <input type="hidden" name="id" value={id} />
        <Field
          name="title"
          idPrefix="post"
          label="Title"
          error={errors.title}
          defaultValue={defaults.title}
          input={(props) => (
            <input
              type="text"
              maxLength={150}
              className={inputClasses}
              {...props}
            />
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="slug"
            idPrefix="post"
            label="Address"
            hint="/blog/… Leave empty to make it from the title."
            error={errors.slug}
            defaultValue={defaults.slug}
            input={(props) => (
              <input
                type="text"
                maxLength={120}
                className={inputClasses}
                {...props}
              />
            )}
          />
          <Field
            name="categoryId"
            idPrefix="post"
            label="Category"
            error={errors.categoryId}
            defaultValue={defaults.categoryId}
            input={(props) => (
              <select className={inputClasses} {...props}>
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            )}
          />
        </div>
        <Field
          name="excerpt"
          idPrefix="post"
          label="Summary"
          hint="Optional. One or two sentences for the article list; otherwise its first words are used."
          error={errors.excerpt}
          defaultValue={defaults.excerpt}
          input={(props) => (
            <textarea
              rows={2}
              maxLength={300}
              className={`${inputClasses} h-auto py-2`}
              {...props}
            />
          )}
        />

        <div>
          <span
            id={`${formId}-body-label`}
            className="block text-sm font-medium text-gray-700"
          >
            Article
          </span>
          <p id={`${formId}-body-hint`} className="text-xs text-gray-500">
            Use Heading for sections. At least 150 words to publish.
          </p>
          <RichTextEditor
            name="body"
            label="Article"
            describedBy={`${formId}-body-hint`}
            initialHtml={defaults.body}
          />
          {errors.body && (
            <p className="mt-1 text-sm text-red-700">{errors.body}</p>
          )}
        </div>

        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium text-gray-700">
            Related universities
          </legend>
          <p className="text-xs text-gray-500">
            Shown as cards under the article. Up to {MAX_RELATED_UNIVERSITIES}.
          </p>
          <div className="grid max-h-56 gap-1 overflow-y-auto rounded-md border border-gray-200 p-2 sm:grid-cols-2">
            {universities.map((university) => (
              <label
                key={university.id}
                className="flex items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  name="universityIds"
                  value={university.id}
                  defaultChecked={defaults.universityIds.includes(
                    university.id,
                  )}
                  className="size-4"
                />
                {university.name}
              </label>
            ))}
          </div>
          {errors.universityIds && (
            <p className="text-sm text-red-700">{errors.universityIds}</p>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="authorName"
            idPrefix="post"
            label="Byline"
            error={errors.authorName}
            defaultValue={defaults.authorName}
            input={(props) => (
              <input
                type="text"
                maxLength={80}
                className={inputClasses}
                {...props}
              />
            )}
          />
          <Field
            name="seoTitle"
            idPrefix="post"
            label="Google title"
            hint="Optional. Up to 70 characters."
            error={errors.seoTitle}
            defaultValue={defaults.seoTitle}
            input={(props) => (
              <input
                type="text"
                maxLength={70}
                className={inputClasses}
                {...props}
              />
            )}
          />
        </div>
        <Field
          name="seoDescription"
          idPrefix="post"
          label="Google description"
          hint="Optional. Up to 170 characters."
          error={errors.seoDescription}
          defaultValue={defaults.seoDescription}
          input={(props) => (
            <textarea
              rows={2}
              maxLength={170}
              className={`${inputClasses} h-auto py-2`}
              {...props}
            />
          )}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending}>
            Save
          </Button>
          <Message state={state} />
        </div>
      </form>

      <form
        action={coverAction}
        className="grid gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-[auto_1fr] sm:items-start"
      >
        <input type="hidden" name="id" value={id} />
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- our own resized file
          <img
            src={coverUrl}
            alt={coverAlt}
            className="aspect-video w-48 rounded-md object-cover"
          />
        ) : (
          <div className="flex aspect-video w-48 items-center justify-center rounded-md bg-surface-alt text-xs text-gray-500">
            No cover photo
          </div>
        )}
        <div className="grid gap-2">
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-gray-700">Cover photo</span>
            <input
              type="file"
              name="file"
              accept={ACCEPT_ATTRIBUTE}
              required
              className="text-sm"
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-gray-700">
              Describe the photo
            </span>
            <input
              name="alt"
              required
              maxLength={150}
              placeholder="e.g. Students outside a university library"
              className={inputClasses}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              size="sm"
              variant="outline"
              loading={uploading}
            >
              {coverUrl ? "Replace photo" : "Upload photo"}
            </Button>
            <Message state={cover} />
          </div>
        </div>
      </form>

      <form
        action={visibilityAction}
        className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4"
      >
        <input type="hidden" name="id" value={id} />
        <input
          type="hidden"
          name="visibility"
          value={live ? "hidden" : "live"}
        />
        <p className="text-sm text-gray-700">
          {live
            ? "This article is live on the site."
            : "This article is hidden. Save your changes, then publish."}
        </p>
        <Button
          type="submit"
          size="sm"
          variant={live ? "outline" : "primary"}
          loading={switching}
        >
          {live ? "Hide from the site" : "Publish"}
        </Button>
        <Message state={visibility} />
      </form>
    </div>
  );
}
