import type { CollectionConfig } from "payload";

import { adminOnly, anyone, staffOnly } from "../access";

/** Static pages (Markdown) with their search-engine settings. A missing page shows the built-in text. */
export const Pages: CollectionConfig = {
  slug: "pages",
  labels: { singular: "Сторінка", plural: "Сторінки" },
  admin: { group: "Сайт", useAsTitle: "title", defaultColumns: ["title", "slug", "updatedAt"] },
  access: { create: staffOnly, read: anyone, update: staffOnly, delete: adminOnly },
  fields: [
    { name: "title", type: "text", label: "Заголовок", required: true },
    { name: "slug", type: "text", label: "Адреса", required: true, unique: true },
    { name: "body", type: "textarea", label: "Текст (Markdown)", defaultValue: "" },
    {
      type: "collapsible",
      label: "Для пошукових систем",
      fields: [
        { name: "seo_title", type: "text", label: "Заголовок" },
        { name: "seo_description", type: "textarea", label: "Опис" },
        { name: "noindex", type: "checkbox", label: "Не показувати в пошуку", required: true, defaultValue: false },
      ],
    },
    { name: "is_draft", type: "checkbox", label: "Показувати позначку «Чернетка»", required: true, defaultValue: false },
  ],
};
