import type { CollectionConfig } from "payload";

import { adminOnly, staffOnly, staffOr } from "../access";
import { sourceField } from "../fields";

export const Agents: CollectionConfig = {
  slug: "agents",
  labels: { singular: "Агент", plural: "Агенти" },
  admin: { group: "Нерухомість", useAsTitle: "name", defaultColumns: ["name", "phones", "is_active"] },
  access: {
    create: staffOnly,
    read: staffOr({ is_active: { equals: true } }),
    update: staffOnly,
    delete: adminOnly,
  },
  indexes: [{ fields: ["source", "external_id"], unique: true }],
  fields: [
    { name: "name", type: "text", label: "Ім’я", required: true },
    { name: "phones", type: "text", hasMany: true, label: "Телефони" },
    { name: "email", type: "email", label: "Пошта" },
    { name: "photo_url", type: "text", label: "Фото (ключ у сховищі або посилання)" },
    { name: "is_active", type: "checkbox", label: "Працює зараз", required: true, defaultValue: true },
    sourceField({ admin: { position: "sidebar" } }),
    { name: "external_id", type: "text", label: "Номер у Plektan", admin: { position: "sidebar" } },
  ],
};
