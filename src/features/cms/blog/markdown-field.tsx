"use client";

import { FieldDescription, FieldError, useField } from "@payloadcms/ui";
import dynamic from "next/dynamic";
import type { TextareaFieldClientProps } from "payload";
import { useId, useState } from "react";

import { PostEditorFallback } from "./post-editor-fallback";

// TipTap / ProseMirror are heavy and admin-only: a separate chunk, never on public routes.
const PostEditor = dynamic(() => import("./post-editor").then((module) => module.PostEditor), {
  ssr: false,
  loading: () => <PostEditorFallback />,
});

/**
 * The Markdown body of a post or a page (specs 009, 015) as a visual editor: headings, bold / italic, lists, quotes,
 * links. It stores Markdown, which the site renders as before.
 */
export const MarkdownField = ({ field, path, readOnly }: TextareaFieldClientProps) => {
  const id = useId();
  const { value, setValue, showError } = useField<string>({ potentiallyStalePath: path });
  // The editor reads its content once; later changes come from typing.
  const [initial] = useState(() => (typeof value === "string" ? value : ""));
  const editorId = `${id}-editor`;
  const labelId = `${id}-label`;
  const description = typeof field.admin?.description === "string" ? field.admin.description : undefined;
  const label = typeof field.label === "string" ? field.label : "Текст";

  return (
    <div
      id={`field-${path.replace(/\./g, "__")}`}
      className={["field-type", "dh-markdown-field", showError && "error"].filter(Boolean).join(" ")}
    >
      <span id={labelId} className="field-label">
        {label}
        {field.required && <span className="required">*</span>}
      </span>
      <FieldError path={path} showError={showError} />
      <PostEditor
        id={editorId}
        labelledBy={labelId}
        initialMarkdown={initial}
        onChange={(markdown) => setValue(markdown)}
        readOnly={readOnly}
        invalid={showError}
        describedBy={description ? `${id}-description` : undefined}
      />
      {description && (
        <div id={`${id}-description`}>
          <FieldDescription description={description} path={path} />
        </div>
      )}
    </div>
  );
};
