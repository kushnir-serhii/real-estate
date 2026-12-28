import type { CollectionConfig, Field } from "payload";

import { adminOnly, nobody, staffOnly } from "../access";
import { retryLeadEndpoint } from "../endpoints/lead-retry";
import { selectOptions } from "../fields";

const KIND_LABELS = { property_request: "Щодо об’єкта", general: "Загальна", ai: "З асистентом" } as const;
const DELIVERY_LABELS = { pending: "Очікує", sent: "Надіслано", failed: "Помилка", skipped: "Пропущено" } as const;

const dateTime = (name: string, label: string): Field => ({
  name,
  type: "date",
  label,
  admin: { date: { pickerAppearance: "dayAndTime" } },
});

/** Delivery state of one outside service: every attempt is recorded and failed ones are retried. */
const delivery = (channel: "plektan" | "telegram", title: string, extra: Field[]): Field => ({
  type: "collapsible",
  label: title,
  fields: [
    {
      name: `${channel}_status`,
      type: "select",
      label: "Стан",
      required: true,
      defaultValue: "pending",
      index: true,
      options: selectOptions(DELIVERY_LABELS),
    },
    { name: `${channel}_attempts`, type: "number", label: "Спроб", required: true, defaultValue: 0, min: 0 },
    { name: `${channel}_error`, type: "textarea", label: "Помилка" },
    { ...dateTime(`${channel}_next_attempt_at`, "Наступна спроба"), index: true } as Field,
    dateTime(`${channel}_alerted_at`, "Менеджера попереджено"),
    ...extra,
  ],
});

/** Requests from visitors. Never public; the site writes them in server code (`overrideAccess`). Staff only read. */
export const Leads: CollectionConfig = {
  slug: "leads",
  labels: { singular: "Заявка", plural: "Заявки" },
  admin: {
    group: "Заявки",
    useAsTitle: "name",
    defaultColumns: ["name", "phone", "kind", "plektan_status", "telegram_status", "createdAt"],
    listSearchableFields: ["name", "phone"],
  },
  access: { create: nobody, read: staffOnly, update: nobody, delete: adminOnly },
  disableDuplicate: true,
  endpoints: [{ path: "/:id/retry", method: "post", handler: retryLeadEndpoint }],
  fields: [
    { name: "kind", type: "select", label: "Вид", required: true, index: true, options: selectOptions(KIND_LABELS) },
    { name: "name", type: "text", label: "Ім’я", required: true },
    { name: "phone", type: "text", label: "Телефон", required: true },
    { name: "email", type: "text", label: "Пошта" },
    { name: "message", type: "textarea", label: "Повідомлення" },
    { name: "property", type: "relationship", relationTo: "properties", label: "Об’єкт", index: true },
    { name: "payload", type: "json", label: "Побажання" },
    { name: "page_url", type: "text", label: "Сторінка, з якої надіслано" },
    { name: "utm", type: "json", label: "Рекламні мітки" },
    { ...dateTime("consent_at", "Згода на обробку даних"), required: true } as Field,
    { name: "client_request_id", type: "text", label: "Номер відправлення форми", required: true, unique: true },
    delivery("plektan", "Plektan", [{ name: "plektan_item_id", type: "text", label: "Номер заявки в Plektan" }]),
    delivery("telegram", "Telegram", []),
  ],
};
