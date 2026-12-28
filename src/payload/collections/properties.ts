import type { CollectionConfig, Field } from "payload";

import { CURRENCIES, DEALS, PROPERTY_TYPES } from "../../lib/db/property-values";
import { staffField, staffOnly, staffOr } from "../access";
import { selectOptions, sourceField, wholeNumber } from "../fields";
import { deletePropertyChildren, linkPropertyPhotos, setHiddenAt } from "../hooks/property-hooks";
import { applyStaffPropertyRules } from "../hooks/staff-property";
import { deleteDraft, publishField, staffFieldInAdminMode, staffInAdminMode } from "../source-mode";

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

// The catalogue's data: in Plektan mode it is read-only (only the search texts and «Ексклюзив» stay editable).
const content = { create: staffFieldInAdminMode, update: staffFieldInAdminMode };
// Written by the server alone (hooks and the sync).
const serverOnly = { create: () => false, update: () => false };

const readOnlyDate = (name: string, label: string): Field => ({
  name,
  type: "date",
  label,
  access: serverOnly,
  admin: { readOnly: true, position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
});

export const Properties: CollectionConfig = {
  slug: "properties",
  labels: { singular: "Об’єкт", plural: "Об’єкти" },
  admin: { group: "Нерухомість", useAsTitle: "title", defaultColumns: ["title", "deal", "property_type", "status"] },
  access: {
    create: staffInAdminMode,
    read: staffOr({ status: { equals: "published" } }),
    update: staffOnly,
    delete: deleteDraft,
  },
  disableDuplicate: true,
  indexes: [
    { fields: ["source", "external_id"], unique: true },
    { fields: ["status", "deal", "property_type"] },
  ],
  hooks: {
    beforeChange: [applyStaffPropertyRules, setHiddenAt],
    afterChange: [linkPropertyPhotos],
    beforeDelete: [deletePropertyChildren],
  },
  fields: [
    { name: "title", type: "text", label: "Назва", required: true, access: content },
    {
      name: "slug",
      type: "text",
      label: "Адреса сторінки",
      required: true,
      unique: true,
      // Built from the title by the server and stable once published (it is in the search index).
      access: serverOnly,
      admin: { readOnly: true, position: "sidebar" },
      // Empty in the form: the server fills it in before saving.
      validate: (): true => true,
    },
    { name: "description", type: "textarea", label: "Опис", access: content },
    {
      name: "photos",
      type: "upload",
      relationTo: "property-photos",
      hasMany: true,
      label: "Фото",
      access: content,
      admin: { description: "Перетягніть, щоб змінити порядок. Перше фото — головне." },
    },
    {
      type: "row",
      fields: [
        { name: "deal", type: "select", label: "Угода", required: true, options: selectOptions(DEAL_LABELS), access: content },
        { name: "property_type", type: "select", label: "Тип", required: true, options: selectOptions(PROPERTY_TYPE_LABELS), access: content },
        { name: "prop_kind", type: "text", label: "Вид (код Plektan)", access: content },
      ],
    },
    {
      type: "row",
      fields: [
        wholeNumber("price_amount", "Ціна", { access: content }),
        { name: "currency", type: "select", label: "Валюта", options: CURRENCIES.map((value) => ({ value, label: value })), access: content },
        wholeNumber("price_usd", "Ціна в доларах", { index: true, access: serverOnly, admin: { readOnly: true } }),
        wholeNumber("price_per_m2", "Ціна за м²", { access: serverOnly, admin: { readOnly: true } }),
      ],
    },
    {
      type: "row",
      fields: [
        { name: "area_total", type: "number", label: "Площа загальна, м²", min: 0, index: true, access: content },
        { name: "area_life", type: "number", label: "Площа житлова, м²", min: 0, access: content },
        { name: "area_kitchen", type: "number", label: "Площа кухні, м²", min: 0, access: content },
        { name: "area_lot", type: "number", label: "Площа ділянки, соток", min: 0, access: content },
      ],
    },
    {
      type: "row",
      fields: [
        wholeNumber("room_count", "Кімнат", { index: true, access: content }),
        { name: "storey", type: "number", label: "Поверх", access: content },
        { name: "storeys", type: "number", label: "Поверхів у будинку", access: content },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "repair", type: "text", label: "Ремонт (код)", access: content },
        { name: "wall_material", type: "text", label: "Матеріал стін (код)", access: content },
        { name: "housing_class", type: "text", label: "Клас житла (код)", access: content },
      ],
    },
    { name: "is_newbuilding", type: "checkbox", label: "Новобудова", required: true, defaultValue: false, access: content },
    {
      type: "row",
      fields: [
        { name: "locality", type: "text", label: "Населений пункт", access: content },
        { name: "district", type: "text", label: "Район", index: true, access: content },
        { name: "street", type: "text", label: "Вулиця", access: content },
        { name: "house", type: "text", label: "Номер будинку (не видно на сайті)", access: { ...staffRead, ...content } },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "lat", type: "number", label: "Широта", access: content },
        { name: "lng", type: "number", label: "Довгота", access: content },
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
      access: { create: publishField, update: publishField },
      admin: { position: "sidebar" },
    },
    { name: "is_exclusive", type: "checkbox", label: "Ексклюзив", required: true, defaultValue: false, admin: { position: "sidebar" } },
    {
      name: "agent",
      type: "relationship",
      relationTo: "agents",
      label: "Агент",
      index: true,
      access: { ...staffRead, ...content },
      admin: { position: "sidebar" },
    },
    {
      name: "published_at",
      type: "date",
      label: "Опубліковано",
      index: true,
      access: serverOnly,
      admin: { position: "sidebar", readOnly: true, date: { pickerAppearance: "dayAndTime" } },
    },
    readOnlyDate("hidden_at", "Знято з сайту"),
    sourceField({ access: serverOnly, admin: { position: "sidebar", readOnly: true } }),
    { name: "external_id", type: "text", label: "Номер у Plektan", access: serverOnly, admin: { position: "sidebar", readOnly: true } },
    readOnlyDate("source_updated_at", "Змінено в Plektan"),
    readOnlyDate("synced_at", "Отримано з Plektan"),
    { name: "raw", type: "json", label: "Відповідь Plektan", access: { ...staffRead, ...serverOnly }, admin: { readOnly: true } },
  ],
};
