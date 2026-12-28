"use client";

import { useFormFields } from "@payloadcms/ui";
import type { TextFieldClientProps } from "payload";

import { SEO_RECOMMENDED } from "@/features/pages/page-seo";
import { SeoLengthHint } from "./seo-length-hint";

type SeoHintProps = Pick<TextFieldClientProps, "path"> & {
  kind: "title" | "description";
  /** The field's `maxLength`. */
  limit: number;
  /** What the site shows when the field is empty. */
  emptyText: string;
};

/** `afterInput` of an SEO title / description: the live length and what an empty field means (spec 009). */
export const SeoHint = ({ path, kind, limit, emptyText }: SeoHintProps) => {
  const value = useFormFields(([fields]) => fields[path]?.value);
  const length = typeof value === "string" ? value.trim().length : 0;
  return (
    <p className="dh-small dh-seo-hint-line" aria-live="polite">
      <SeoLengthHint length={length} range={SEO_RECOMMENDED[kind]} limit={limit} emptyText={emptyText} />
    </p>
  );
};
