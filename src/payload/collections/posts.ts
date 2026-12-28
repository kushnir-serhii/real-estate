import type { CollectionConfig } from "payload";

import { BLOG_CATEGORIES, BLOG_RELATED_MAX } from "../../constants/blog";
import { POST_LIMITS, POST_SLUG_PATTERN } from "../../lib/db/post-values";
import { adminOnly, staffOnly, staffOr } from "../access";
import { dropRemovedMedia, linkOwnedMedia } from "../hooks/property-hooks";
import { applyStaffPostRules } from "../hooks/staff-post";

const STATUS_OPTIONS = [
  { value: "draft", label: "Чернетка" },
  { value: "published", label: "Опубліковано" },
];

export const Posts: CollectionConfig = {
  slug: "posts",
  labels: { singular: "Стаття", plural: "Статті" },
  admin: { group: "Сайт", useAsTitle: "title", defaultColumns: ["title", "category", "status", "published_at"] },
  access: {
    create: staffOnly,
    read: staffOr({ status: { equals: "published" } }),
    update: staffOnly,
    delete: adminOnly,
  },
  disableDuplicate: true,
  hooks: {
    beforeValidate: [applyStaffPostRules],
    // Set on the first publish and kept afterwards.
    beforeChange: [
      ({ data, originalDoc }) => {
        const publishedAt = data.published_at ?? originalDoc?.published_at;
        if (publishedAt) return { ...data, published_at: publishedAt };
        return data.status === "published" ? { ...data, published_at: new Date().toISOString() } : data;
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        await dropRemovedMedia({ collection: "post-covers", field: "post", ownerId: doc.id, media: doc.cover ?? [], previous: previousDoc?.cover ?? [], req });
        await linkOwnedMedia({ collection: "post-covers", field: "post", ownerId: doc.id, media: doc.cover ?? [], req });
        return doc;
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: "post-covers", where: { post: { equals: id } }, req });
      },
    ],
  },
  fields: [
    { name: "title", type: "text", label: "Заголовок", required: true, maxLength: POST_LIMITS.title },
    {
      name: "slug",
      type: "text",
      label: "Адреса статті",
      required: true,
      unique: true,
      maxLength: POST_LIMITS.slug,
      // Stable once published: it is in the search index.
      access: { update: ({ doc }) => !doc?.published_at },
      admin: { description: "Латинські літери, цифри та дефіси. Порожнє поле — з заголовка. Після публікації не змінюється." },
      // Empty passes: the server builds it from the title.
      validate: (value: unknown) => {
        if (value === undefined || value === null || value === "") return true;
        if (typeof value !== "string" || !POST_SLUG_PATTERN.test(value)) return "Лише латинські літери, цифри та дефіси";
        return value.length <= POST_LIMITS.slug || `Не більше ${POST_LIMITS.slug} символів`;
      },
    },
    { name: "excerpt", type: "textarea", label: "Короткий опис", maxLength: POST_LIMITS.excerpt, defaultValue: "" },
    { name: "body", type: "textarea", label: "Текст (Markdown)", maxLength: POST_LIMITS.body, defaultValue: "" },
    { name: "cover", type: "upload", relationTo: "post-covers", label: "Обкладинка" },
    { name: "cover_alt", type: "text", label: "Опис обкладинки", maxLength: POST_LIMITS.coverAlt },
    { name: "tags", type: "text", hasMany: true, label: "Теги", maxRows: POST_LIMITS.tags, maxLength: POST_LIMITS.tag },
    {
      name: "related_properties",
      type: "relationship",
      relationTo: "properties",
      hasMany: true,
      maxRows: BLOG_RELATED_MAX,
      label: "Об’єкти до статті",
    },
    {
      type: "collapsible",
      label: "Для пошукових систем",
      fields: [
        { name: "seo_title", type: "text", label: "Заголовок", maxLength: POST_LIMITS.seoTitle },
        { name: "seo_description", type: "textarea", label: "Опис", maxLength: POST_LIMITS.seoDescription },
        { name: "noindex", type: "checkbox", label: "Не показувати в пошуку", required: true, defaultValue: false },
      ],
    },
    { name: "status", type: "select", label: "Стан", required: true, defaultValue: "draft", options: STATUS_OPTIONS, index: true, admin: { position: "sidebar" } },
    {
      name: "published_at",
      type: "date",
      label: "Опубліковано",
      index: true,
      access: { create: () => false, update: () => false },
      admin: { position: "sidebar", readOnly: true, date: { pickerAppearance: "dayAndTime" } },
    },
    {
      name: "category",
      type: "select",
      label: "Категорія",
      required: true,
      index: true,
      options: BLOG_CATEGORIES.map(({ key, label }) => ({ value: key, label })),
      admin: { position: "sidebar" },
    },
    { name: "author", type: "relationship", relationTo: "agents", label: "Автор", index: true, admin: { position: "sidebar" } },
  ],
};
