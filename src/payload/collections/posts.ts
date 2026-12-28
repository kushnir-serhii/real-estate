import type { CollectionConfig } from "payload";

import { BLOG_CATEGORIES, BLOG_RELATED_MAX } from "../../constants/blog";
import { SEO_RECOMMENDED } from "../../features/pages/page-seo";
import { POST_LIMITS, POST_SLUG_PATTERN } from "../../lib/db/post-values";
import { adminOnly, staffOnly, staffOr } from "../access";
import { dropRemovedMedia, linkOwnedMedia } from "../hooks/property-hooks";
import { applyStaffPostRules } from "../hooks/staff-post";
import { COVER_REMOVE_GUARD, deleteGuards } from "./storage-guards";

const MARKDOWN_FIELD = "/features/cms/blog/markdown-field#MarkdownField";

const seoHint = (kind: "title" | "description", limit: number, emptyText: string) => ({
  components: {
    afterInput: [{ path: "/features/cms/seo/seo-hint#SeoHint", clientProps: { kind, limit, emptyText } }],
  },
});

const STATUS_OPTIONS = [
  { value: "draft", label: "Чернетка" },
  { value: "published", label: "Опубліковано" },
];

export const Posts: CollectionConfig = {
  slug: "posts",
  labels: { singular: "Стаття", plural: "Статті" },
  admin: { group: "Сайт", useAsTitle: "title", defaultColumns: ["title", "category", "status", "published_at"], components: deleteGuards("post") },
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
    {
      name: "excerpt",
      type: "textarea",
      label: "Короткий опис",
      maxLength: POST_LIMITS.excerpt,
      defaultValue: "",
      admin: { description: "Два-три речення для списку статей. Потрібен, щоб опублікувати." },
    },
    {
      name: "body",
      type: "textarea",
      label: "Текст статті",
      maxLength: POST_LIMITS.body,
      defaultValue: "",
      admin: { components: { Field: MARKDOWN_FIELD } },
    },
    {
      name: "cover",
      type: "upload",
      relationTo: "post-covers",
      label: "Обкладинка",
      admin: {
        description: "Горизонтальне фото, JPEG, PNG або WebP. Показується у списку, на сторінці статті й у соцмережах.",
        components: { afterInput: [COVER_REMOVE_GUARD] },
      },
    },
    {
      name: "cover_alt",
      type: "text",
      label: "Опис обкладинки",
      maxLength: POST_LIMITS.coverAlt,
      admin: { description: "Що на фото, одним реченням: для незрячих і для Google. Порожньо — заголовок статті." },
    },
    { name: "tags", type: "text", hasMany: true, label: "Теги", maxRows: POST_LIMITS.tags, maxLength: POST_LIMITS.tag },
    {
      name: "related_properties",
      type: "relationship",
      relationTo: "properties",
      hasMany: true,
      maxRows: BLOG_RELATED_MAX,
      label: "Об’єкти до статті",
      admin: {
        description: `До ${BLOG_RELATED_MAX} об’єктів під статтею, у цьому порядку. Приховані об’єкти на сайті не показуються.`,
      },
    },
    {
      type: "collapsible",
      label: "Для пошукових систем",
      fields: [
        {
          name: "seo_title",
          type: "text",
          label: "Заголовок",
          maxLength: POST_LIMITS.seoTitle,
          admin: seoHint(
            "title",
            POST_LIMITS.seoTitle,
            `Порожньо — у пошуку буде заголовок статті з назвою агентства. Якщо заповнюєте, рекомендовано ${SEO_RECOMMENDED.title.min}–${SEO_RECOMMENDED.title.max} символів разом із назвою агентства.`,
          ),
        },
        {
          name: "seo_description",
          type: "textarea",
          label: "Опис",
          maxLength: POST_LIMITS.seoDescription,
          admin: seoHint(
            "description",
            POST_LIMITS.seoDescription,
            `Порожньо — у пошуку буде короткий опис статті. Якщо заповнюєте, рекомендовано ${SEO_RECOMMENDED.description.min}–${SEO_RECOMMENDED.description.max} символів.`,
          ),
        },
        {
          name: "noindex",
          type: "checkbox",
          label: "Не показувати в пошуку",
          required: true,
          defaultValue: false,
          admin: { description: "Стаття буде на сайті, але Google її не показуватиме." },
        },
        {
          name: "serp_preview",
          type: "ui",
          label: "Вигляд у Google",
          admin: {
            components: { Field: { path: "/features/cms/seo/serp-preview-field#SerpPreviewField", clientProps: { kind: "post" } } },
          },
        },
      ],
    },
    { name: "status", type: "select", label: "Стан", required: true, defaultValue: "draft", options: STATUS_OPTIONS, index: true, admin: { position: "sidebar" } },
    {
      name: "published_at",
      type: "date",
      label: "Опубліковано",
      index: true,
      access: { create: () => false, update: () => false },
      admin: { position: "sidebar", readOnly: true, date: { pickerAppearance: "dayAndTime", displayFormat: "dd.MM.yyyy, HH:mm" } },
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
