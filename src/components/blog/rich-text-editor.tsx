"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  type LucideIcon,
  Quote,
  Redo2,
  Undo2,
} from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/cn";

/**
 * A writing editor for blog articles (BLOG-02) and the site's pages (About,
 * Terms, Privacy…): headings, bold, italic, lists, quotes and links, like a
 * word processor, so the client never types HTML. What it produces goes in a
 * hidden field and is cleaned again on the server (sanitise-html.ts)
 * whatever arrives.
 */
export function RichTextEditor({
  name,
  initialHtml,
  label,
  describedBy,
}: {
  name: string;
  initialHtml: string;
  label: string;
  describedBy?: string;
}) {
  const [html, setHtml] = useState(initialHtml);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        codeBlock: false,
        code: false,
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto", "tel"],
          HTMLAttributes: { rel: "noopener noreferrer" },
        },
      }),
    ],
    content: initialHtml,
    // Rendered on the server first: build the editor in the browser only.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        class:
          "prose-page min-h-80 px-4 py-3 text-[15px] leading-relaxed focus:outline-none",
      },
    },
    onUpdate: ({ editor: current }) => setHtml(current.getHTML()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            h2: e.isActive("heading", { level: 2 }),
            h3: e.isActive("heading", { level: 3 }),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            link: e.isActive("link"),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  function setLink() {
    if (!editor) return;
    const current = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(
      "Link address (https://…)",
      current ?? "https://",
    );
    if (url === null) return;
    if (url.trim() === "" || url.trim() === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: url.trim() })
      .run();
  }

  const buttons: {
    label: string;
    icon: LucideIcon;
    active?: boolean;
    disabled?: boolean;
    run: () => void;
  }[] = editor
    ? [
        {
          label: "Heading",
          icon: Heading2,
          active: state?.h2,
          run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        },
        {
          label: "Subheading",
          icon: Heading3,
          active: state?.h3,
          run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        },
        {
          label: "Bold",
          icon: Bold,
          active: state?.bold,
          run: () => editor.chain().focus().toggleBold().run(),
        },
        {
          label: "Italic",
          icon: Italic,
          active: state?.italic,
          run: () => editor.chain().focus().toggleItalic().run(),
        },
        {
          label: "Bulleted list",
          icon: List,
          active: state?.bullet,
          run: () => editor.chain().focus().toggleBulletList().run(),
        },
        {
          label: "Numbered list",
          icon: ListOrdered,
          active: state?.ordered,
          run: () => editor.chain().focus().toggleOrderedList().run(),
        },
        {
          label: "Quote",
          icon: Quote,
          active: state?.quote,
          run: () => editor.chain().focus().toggleBlockquote().run(),
        },
        { label: "Link", icon: Link2, active: state?.link, run: setLink },
        {
          label: "Undo",
          icon: Undo2,
          disabled: !state?.canUndo,
          run: () => editor.chain().focus().undo().run(),
        },
        {
          label: "Redo",
          icon: Redo2,
          disabled: !state?.canRedo,
          run: () => editor.chain().focus().redo().run(),
        },
      ]
    : [];

  return (
    <div className="mt-1 overflow-hidden rounded-md border border-gray-300 bg-white focus-within:border-primary-500">
      <input type="hidden" name={name} value={html} />
      <div
        role="toolbar"
        aria-label={`${label}: formatting`}
        className="flex flex-wrap gap-1 border-b border-gray-200 bg-surface-alt p-1"
      >
        {buttons.map(({ label: text, icon: Icon, active, disabled, run }) => (
          <button
            key={text}
            type="button"
            title={text}
            aria-label={text}
            aria-pressed={active ?? undefined}
            disabled={disabled}
            onClick={run}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded text-gray-700 hover:bg-white disabled:text-gray-300",
              active && "bg-white text-primary-700 shadow-xs",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
