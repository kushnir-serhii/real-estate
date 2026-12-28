import type { CollectionConfig, Field } from "payload";

import { DELIVERY_STATUS_LABELS } from "../../features/cms/leads/delivery-labels";
import { LEAD_KIND_LABELS } from "../../features/cms/leads/lead-kind-labels";
import { leadListWhereFromQuery } from "../../lib/db/lead-list-filters";
import { adminOnly, nobody, staffOnly } from "../access";
import { retryLeadEndpoint } from "../endpoints/lead-retry";
import { selectOptions } from "../fields";

const DELIVERY_CELL = "/features/cms/leads/delivery-status-cell#DeliveryStatusCell";

const dateTime = (name: string, label: string): Field => ({
  name,
  type: "date",
  label,
  admin: { date: { pickerAppearance: "dayAndTime", displayFormat: "dd.MM.yyyy, HH:mm" } },
});

/** Delivery state of one outside service: every attempt is recorded and failed ones are retried. */
const delivery = (channel: "plektan" | "telegram", title: string, extra: Field[]): Field => ({
  type: "collapsible",
  label: `Доставка в ${title}`,
  admin: { initCollapsed: true },
  fields: [
    {
      name: `${channel}_status`,
      type: "select",
      // The list column is named after the service; the badge says the state.
      label: title,
      required: true,
      defaultValue: "pending",
      index: true,
      options: selectOptions(DELIVERY_STATUS_LABELS),
      admin: { components: { Cell: DELIVERY_CELL } },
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
  defaultSort: "-createdAt",
  admin: {
    group: "Заявки",
    useAsTitle: "name",
    defaultColumns: ["name", "phone", "kind", "plektan_status", "telegram_status", "createdAt"],
    // The list's own filters (kind, days, «не доставлено», name or phone) live in the URL: `lead-list-filters.tsx`.
    baseFilter: ({ req }) => leadListWhereFromQuery(req.query),
    components: { beforeListTable: ["/features/cms/leads/lead-list-filters#LeadListFilters"] },
  },
  access: { create: nobody, read: staffOnly, update: nobody, delete: adminOnly },
  disableDuplicate: true,
  endpoints: [{ path: "/:id/retry", method: "post", handler: retryLeadEndpoint }],
  fields: [
    {
      name: "overview",
      type: "ui",
      label: "Заявка",
      admin: { components: { Field: "/features/cms/leads/lead-overview#LeadOverview" } },
    },
    {
      type: "collapsible",
      label: "Усі поля заявки",
      admin: { initCollapsed: true },
      fields: [
        { name: "kind", type: "select", label: "Вид", required: true, index: true, options: selectOptions(LEAD_KIND_LABELS) },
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
      ],
    },
    delivery("plektan", "Plektan", [{ name: "plektan_item_id", type: "text", label: "Номер заявки в Plektan" }]),
    delivery("telegram", "Telegram", []),
  ],
};
