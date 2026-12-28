import type { CollectionConfig } from "payload";

import { adminOnly, staffOnly } from "../access";

/**
 * The AI assistant's storage. Written by server code only (`overrideAccess`); staff read it from a lead.
 * A conversation's messages go with it (the 30-day cleanup).
 */

const access = { create: adminOnly, read: staffOnly, update: adminOnly, delete: adminOnly };

const counter = (name: string, label: string) =>
  ({ name, type: "number", label, required: true, defaultValue: 0 }) as const;

export const AiConversations: CollectionConfig = {
  slug: "ai-conversations",
  labels: { singular: "Розмова з асистентом", plural: "Розмови з асистентом" },
  admin: { group: "Заявки", defaultColumns: ["createdAt", "page_url", "message_count", "lead"] },
  access,
  indexes: [{ fields: ["ip_hash", "createdAt"] }],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: "ai-messages", where: { conversation: { equals: id } }, req });
      },
    ],
  },
  lockDocuments: false,
  fields: [
    { name: "page_url", type: "text", label: "Сторінка" },
    { name: "property", type: "relationship", relationTo: "properties", label: "Об’єкт", index: true },
    { name: "lead", type: "relationship", relationTo: "leads", label: "Заявка", index: true },
    { name: "proposal", type: "json", label: "Запропоновані побажання" },
    counter("message_count", "Повідомлень"),
    counter("input_tokens", "Токенів на вході"),
    counter("output_tokens", "Токенів на виході"),
    counter("cost_usd", "Вартість, $"),
    { name: "ip_hash", type: "text", label: "Зашифрована адреса відвідувача" },
    { name: "turnstile_ok", type: "checkbox", label: "Перевірку на робота пройдено", required: true, defaultValue: false },
  ],
};

export const AiMessages: CollectionConfig = {
  slug: "ai-messages",
  labels: { singular: "Повідомлення асистента", plural: "Повідомлення асистента" },
  admin: { group: "Заявки", defaultColumns: ["createdAt", "role", "content"] },
  access,
  indexes: [
    { fields: ["conversation", "createdAt"] },
    { fields: ["conversation", "client_message_id"], unique: true },
  ],
  lockDocuments: false,
  fields: [
    { name: "conversation", type: "relationship", relationTo: "ai-conversations", label: "Розмова", required: true },
    {
      name: "role",
      type: "select",
      label: "Хто пише",
      required: true,
      options: [
        { value: "user", label: "Відвідувач" },
        { value: "assistant", label: "Асистент" },
        { value: "tool", label: "Службове" },
      ],
    },
    { name: "content", type: "textarea", label: "Текст", defaultValue: "" },
    { name: "data", type: "json", label: "Службові дані" },
    { name: "client_message_id", type: "text", label: "Номер повідомлення від браузера" },
  ],
};

export const AiUsage: CollectionConfig = {
  slug: "ai-usage",
  labels: { singular: "Витрати асистента", plural: "Витрати асистента" },
  admin: { group: "Заявки", useAsTitle: "month", defaultColumns: ["month", "cost_usd"] },
  access,
  lockDocuments: false,
  fields: [
    { name: "month", type: "text", label: "Місяць (перший день)", required: true, unique: true },
    counter("input_tokens", "Токенів на вході"),
    counter("output_tokens", "Токенів на виході"),
    counter("cost_usd", "Вартість, $"),
  ],
};
