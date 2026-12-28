"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useState } from "react";

import { createPostExtensions } from "./post-editor-extensions";
import { PostEditorFallback } from "./post-editor-fallback";
import { PostEditorToolbar } from "./post-editor-toolbar";
import { PostLinkBar } from "./post-link-bar";

type PostEditorProps = {
  /** Id of the editable area. */
  id: string;
  /** Id of the visible field label: names the editable area. */
  labelledBy: string;
  initialMarkdown: string;
  onChange: (markdown: string) => void;
  readOnly?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

/** The visual editor: TipTap in, Markdown out. Loaded only in the admin (`markdown-field.tsx`). */
export const PostEditor = ({ id, labelledBy, initialMarkdown, onChange, readOnly, invalid, describedBy }: PostEditorProps) => {
  const [linkOpen, setLinkOpen] = useState(false);

  const editor = useEditor({
    extensions: createPostExtensions(),
    content: initialMarkdown,
    contentType: "markdown",
    immediatelyRender: false,
    editable: !readOnly,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
        ...(readOnly ? { "aria-readonly": "true" } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        class: "dh-editor__area",
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getMarkdown()),
  });

  if (!editor) return <PostEditorFallback />;

  const closeLink = () => {
    setLinkOpen(false);
    editor.chain().focus().run();
  };

  const applyLink = (href: string) => {
    const chain = editor.chain().focus();
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      chain.extendMarkRange("link").setLink({ href }).run();
    }
    setLinkOpen(false);
  };

  const removeLink = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  };

  const currentHref = String(editor.getAttributes("link").href ?? "");

  return (
    <div className="dh-editor" data-invalid={invalid ? "" : undefined} data-readonly={readOnly ? "" : undefined}>
      {!readOnly && (
        <PostEditorToolbar editor={editor} linkOpen={linkOpen} onToggleLink={() => setLinkOpen((open) => !open)} />
      )}
      {linkOpen && (
        <PostLinkBar
          initialHref={currentHref}
          onApply={applyLink}
          onRemove={editor.isActive("link") ? removeLink : null}
          onClose={closeLink}
        />
      )}
      <div className="dh-editor__scroll">
        <EditorContent editor={editor} className="dh-editor__content" />
      </div>
    </div>
  );
};
