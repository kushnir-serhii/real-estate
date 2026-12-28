import type { CollectionBeforeValidateHook, CollectionConfig, PayloadHandler } from "payload";
import { ValidationError } from "payload";

import { DEFAULT_PAGES, PAGE_LIMITS, PAGE_SLUGS, type PageSlug } from "../../constants/pages";
import { isSameOriginRequest } from "../../lib/http/same-origin";
import type { Page } from "../../payload-types";
import { adminOnly, anyone, isStaffUser, staffOnly } from "../access";

const isPageSlug = (value: unknown): value is PageSlug => (PAGE_SLUGS as readonly unknown[]).includes(value);

// The site shows only these pages, and only the privacy text has a «draft» notice.
const applyStaffPageRules: CollectionBeforeValidateHook<Page> = ({ data, originalDoc, req }) => {
  if (!data || !isStaffUser(req.user)) return data;
  if (typeof data.body === "string") data.body = data.body.trimEnd();
  const slug = data.slug ?? originalDoc?.slug;
  if (!isPageSlug(slug)) {
    throw new ValidationError({
      collection: "pages",
      errors: [{ path: "slug", message: `Адреса сторінки — одна з: ${PAGE_SLUGS.join(", ")}` }],
      req,
    });
  }
  return slug === "privacy" ? data : { ...data, is_draft: false };
};

/**
 * `POST /api/cms/pages/defaults`: without a body, creates the pages that don't exist yet from the built-in texts;
 * with `{ "slug": "…" }`, puts that page back to its built-in text.
 */
const restoreDefaults: PayloadHandler = async (req) => {
  if (!isStaffUser(req.user)) return Response.json({ message: "Немає доступу" }, { status: 403 });
  if (!isSameOriginRequest(req as unknown as Request)) return Response.json({ message: "Запит відхилено" }, { status: 403 });
  const body: unknown = await req.json?.().catch(() => null);
  const slug = typeof body === "object" && body !== null && "slug" in body ? body.slug : undefined;
  if (slug !== undefined && !isPageSlug(slug)) return Response.json({ message: "Невідома сторінка" }, { status: 400 });

  const changed: PageSlug[] = [];
  for (const target of slug === undefined ? PAGE_SLUGS : [slug]) {
    const { docs } = await req.payload.find({ collection: "pages", where: { slug: { equals: target } }, limit: 1, depth: 0, req });
    const data = { slug: target, ...DEFAULT_PAGES[target] };
    if (!docs[0]) await req.payload.create({ collection: "pages", data, depth: 0, req });
    else if (slug !== undefined) await req.payload.update({ collection: "pages", id: docs[0].id, data, depth: 0, req });
    else continue;
    changed.push(target);
  }
  return Response.json({ ok: true, changed });
};

/** Static pages (Markdown) with their search-engine settings. A missing page shows the built-in text. */
export const Pages: CollectionConfig = {
  slug: "pages",
  labels: { singular: "Сторінка", plural: "Сторінки" },
  admin: { group: "Сайт", useAsTitle: "title", defaultColumns: ["title", "slug", "updatedAt"] },
  access: { create: staffOnly, read: anyone, update: staffOnly, delete: adminOnly },
  disableDuplicate: true,
  hooks: { beforeValidate: [applyStaffPageRules] },
  endpoints: [{ path: "/defaults", method: "post", handler: restoreDefaults }],
  fields: [
    { name: "title", type: "text", label: "Заголовок", required: true, maxLength: PAGE_LIMITS.title },
    {
      name: "slug",
      type: "text",
      label: "Адреса",
      required: true,
      unique: true,
      admin: { description: PAGE_SLUGS.join(", ") },
    },
    { name: "body", type: "textarea", label: "Текст (Markdown)", defaultValue: "", maxLength: PAGE_LIMITS.body },
    {
      type: "collapsible",
      label: "Для пошукових систем",
      fields: [
        { name: "seo_title", type: "text", label: "Заголовок", maxLength: PAGE_LIMITS.seoTitle },
        { name: "seo_description", type: "textarea", label: "Опис", maxLength: PAGE_LIMITS.seoDescription },
        { name: "noindex", type: "checkbox", label: "Не показувати в пошуку", required: true, defaultValue: false },
      ],
    },
    { name: "is_draft", type: "checkbox", label: "Показувати позначку «Чернетка»", required: true, defaultValue: false },
  ],
};
