// Relative imports only: the Payload CLI loads this file too.
import { ValidationError, type CollectionBeforeValidateHook } from "payload";

import { slugifyTitle } from "../../lib/db/post-slug";
import type { Post } from "../../payload-types";
import { isStaffUser } from "../access";
import { trimmed, type FieldError } from "../staff-data";

/** What staff type into a post, tidied and checked (spec 015): empty slug from the title, publish needs the texts. */

const idOf = (value: unknown): string =>
  typeof value === "object" && value !== null && "id" in value ? String(value.id) : String(value);

export const applyStaffPostRules: CollectionBeforeValidateHook<Post> = ({ data, originalDoc, req }) => {
  if (!data || !isStaffUser(req.user)) return data;
  for (const field of ["title", "slug", "cover_alt", "seo_title", "seo_description"] as const) {
    if (data[field] !== undefined) Object.assign(data, { [field]: trimmed(data[field]) });
  }
  // The start of a Markdown body is not trimmed: indentation can matter.
  if (typeof data.body === "string") data.body = data.body.trimEnd();
  if (typeof data.excerpt === "string") data.excerpt = data.excerpt.trim();
  if (data.tags) data.tags = [...new Set(data.tags.map((tag) => tag.trim()).filter(Boolean))];
  if (data.related_properties) {
    data.related_properties = [...new Set(data.related_properties.map(idOf))];
  }

  const next = { ...originalDoc, ...data };
  if (!next.slug && next.title) data.slug = slugifyTitle(next.title);

  if (next.status === "published") {
    const errors: FieldError[] = [];
    if (!next.excerpt?.trim()) {
      errors.push({ path: "excerpt", message: "Щоб опублікувати, додайте короткий опис: він показується в списку статей" });
    }
    if (!next.body?.trim()) errors.push({ path: "body", message: "Щоб опублікувати, напишіть текст статті" });
    if (errors.length > 0) throw new ValidationError({ collection: "posts", errors, req });
  }
  return data;
};
