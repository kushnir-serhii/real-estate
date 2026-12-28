import type { CollectionConfig, Field } from "payload";

import { CURRENCIES, DEALS, PROPERTY_TYPES } from "../../lib/db/property-values";
import { adminOnly, staffField, staffOnly, staffOr } from "../access";
import { selectOptions, sourceField, wholeNumber } from "../fields";
import { deletePropertyChildren, linkPropertyPhotos, setHiddenAt } from "../hooks/property-hooks";

const DEAL_LABELS: Record<(typeof DEALS)[number], string> = {
  sell: "Продаж",
  rent_long: "Оренда надовго",
  rent_day: "Оренда подобово",
};

const PROPERTY_TYPE_LABELS: Record<(typeof PROPERTY_TYPES)[number], string> = {
  flat: "Квартира",
  house: "Будинок",
  commercial: "Комерційне приміщення",
  plot: "Ділянка",
};

const STATUS_LABELS = { published: "Опубліковано", hidden: "Приховано" } as const;

// Columns the public never read (`raw`, `house`) and the internal link to the agent.
const staffRead = { read: staffField };

const readOnlyDate = (name: string, label: string): Field => ({
  name,
  type: "date",
  label,
  admin: { readOnly: true, position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
});

export const Properties: CollectionConfig = {
  slug: "properties",
  labels: { singular: "Об’єкт", plural: "Об’єкти" },
  admin: { group: "Нерухомість", useAsTitle: "title", defaultColumns: ["title", "deal", "property_type", "status"] },
  access: {
    create: staffOnly,
    read: staffOr({ status: { equals: "published" } }),
    update: staffOnly,
    delete: adminOnly,
  },
  indexes: [
    { fields: ["source", "external_id"], unique: true },
    { fields: ["status", "deal", "property_type"] },
  ],
  hooks: {
    beforeChange: [setHiddenAt],
    afterChange: [linkPropertyPhotos],
    beforeDelete: [deletePropertyChildren],
  },
  fields: [
    { name: "title", type: "text", label: "Назва", required: true },
    {
      name: "slug",
      type: "text",
      label: "Адреса сторінки",
      required: true,
      unique: true,
      // Stable once published: it is in the search index. Server code (sync) is not bound by this.
      access: { update: ({ doc }) => !doc?.published_at },
    },
    { name: "description", type: "textarea", label: "Опис" },
    {
      name: "photos",
      type: "upload",
      relationTo: "property-photos",
      hasMany: true,
      label: "Фото",
      admin: { description: "Перетягніть, щоб змінити порядок. Перше фото — головне." },
    },
    {
      type: "row",
      fields: [
        { name: "deal", type: "select", label: "Угода", required: true, options: selectOptions(DEAL_LABELS) },
        { name: "property_type", type: "select", label: "Тип", required: true, options: selectOptions(PROPERTY_TYPE_LABELS) },
        { name: "prop_kind", type: "text", label: "Вид (код Plektan)" },
      ],
    },
    {
      type: "row",
      fields: [
        wholeNumber("price_amount", "Ціна"),
        { name: "currency", type: "select", label: "Валюта", options: CURRENCIES.map((value) => ({ value, label: value })) },
        wholeNumber("price_usd", "Ціна в доларах", { index: true }),
        wholeNumber("price_per_m2", "Ціна за м²"),
      ],
    },
    {
      type: "row",
      fields: [
        { name: "area_total", type: "number", label: "Площа загальна, м²", min: 0, index: true },
        { name: "area_life", type: "number", label: "Площа житлова, м²", min: 0 },
        { name: "area_kitchen", type: "number", label: "Площа кухні, м²", min: 0 },
        { name: "area_lot", type: "number", label: "Площа ділянки, соток", min: 0 },
      ],
    },
    {
      type: "row",
      fields: [
        wholeNumber("room_count", "Кімнат", { index: true }),
        { name: "storey", type: "number", label: "Поверх" },
        { name: "storeys", type: "number", label: "Поверхів у будинку" },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "repair", type: "text", label: "Ремонт (код)" },
        { name: "wall_material", type: "text", label: "Матеріал стін (код)" },
        { name: "housing_class", type: "text", label: "Клас житла (код)" },
      ],
    },
    { name: "is_newbuilding", type: "checkbox", label: "Новобудова", required: true, defaultValue: false },
    {
      type: "row",
      fields: [
        { name: "locality", type: "text", label: "Населений пункт" },
        { name: "district", type: "text", label: "Район", index: true },
        { name: "street", type: "text", label: "Вулиця" },
        { name: "house", type: "text", label: "Номер будинку (не видно на сайті)", access: staffRead },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "lat", type: "number", label: "Широта" },
        { name: "lng", type: "number", label: "Довгота" },
      ],
    },
    {
      type: "collapsible",
      label: "Для пошукових систем",
      fields: [
        { name: "seo_title", type: "text", label: "Заголовок" },
        { name: "seo_description", type: "textarea", label: "Опис" },
      ],
    },
    {
      name: "status",
      type: "select",
      label: "Стан",
      required: true,
      defaultValue: "hidden",
      options: selectOptions(STATUS_LABELS),
      admin: { position: "sidebar" },
    },
    { name: "is_exclusive", type: "checkbox", label: "Ексклюзив", required: true, defaultValue: false, admin: { position: "sidebar" } },
    {
      name: "agent",
      type: "relationship",
      relationTo: "agents",
      label: "Агент",
      index: true,
      access: staffRead,
      admin: { position: "sidebar" },
    },
    {
      name: "published_at",
      type: "date",
      label: "Опубліковано",
      index: true,
      admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
    },
    readOnlyDate("hidden_at", "Знято з сайту"),
    sourceField({ admin: { position: "sidebar" } }),
    { name: "external_id", type: "text", label: "Номер у Plektan", admin: { position: "sidebar" } },
    readOnlyDate("source_updated_at", "Змінено в Plektan"),
    readOnlyDate("synced_at", "Отримано з Plektan"),
    { name: "raw", type: "json", label: "Відповідь Plektan", access: staffRead, admin: { readOnly: true } },
  ],
};
