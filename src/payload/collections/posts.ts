import type { CollectionConfig } from "payload";

import { BLOG_CATEGORIES, BLOG_RELATED_MAX } from "../../constants/blog";
import { adminOnly, staffOnly, staffOr } from "../access";
import { linkOwnedMedia } from "../hooks/property-hooks";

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
  hooks: {
    // Set on the first publish and kept afterwards.
    beforeChange: [
      ({ data, originalDoc }) => {
        const publishedAt = data.published_at ?? originalDoc?.published_at;
        if (publishedAt) return { ...data, published_at: publishedAt };
        return data.status === "published" ? { ...data, published_at: new Date().toISOString() } : data;
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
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
    { name: "title", type: "text", label: "Заголовок", required: true, maxLength: 160 },
    {
      name: "slug",
      type: "text",
      label: "Адреса статті",
      required: true,
      unique: true,
      maxLength: 80,
      access: { update: ({ doc }) => !doc?.published_at },
    },
    { name: "excerpt", type: "textarea", label: "Короткий опис", maxLength: 300, defaultValue: "" },
    { name: "body", type: "textarea", label: "Текст (Markdown)", maxLength: 100_000, defaultValue: "" },
    { name: "cover", type: "upload", relationTo: "post-covers", label: "Обкладинка" },
    { name: "cover_alt", type: "text", label: "Опис обкладинки", maxLength: 200 },
    { name: "tags", type: "text", hasMany: true, label: "Теги", maxRows: 10, maxLength: 30 },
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
        { name: "seo_title", type: "text", label: "Заголовок", maxLength: 120 },
        { name: "seo_description", type: "textarea", label: "Опис", maxLength: 320 },
        { name: "noindex", type: "checkbox", label: "Не показувати в пошуку", required: true, defaultValue: false },
      ],
    },
    { name: "status", type: "select", label: "Стан", required: true, defaultValue: "draft", options: STATUS_OPTIONS, index: true, admin: { position: "sidebar" } },
    {
      name: "published_at",
      type: "date",
      label: "Опубліковано",
      index: true,
      admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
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
