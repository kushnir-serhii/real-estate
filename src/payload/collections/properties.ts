import type { CollectionConfig, Field } from "payload";

import { AMENITY_COLUMNS, amenityApplies, type Amenity } from "../../lib/db/property-amenities";
import { SOLD_PAGE_DAYS } from "../../lib/db/property-query";
import { CURRENCIES, DEALS, PROPERTY_LIMITS, PROPERTY_TYPES } from "../../lib/db/property-values";
import { staffField, staffOnly, staffOr } from "../access";
import { selectOptions, sourceField, wholeNumber } from "../fields";
import { deletePropertyChildren, linkPropertyPhotos, setHiddenAt } from "../hooks/property-hooks";
import { applyStaffPropertyRules } from "../hooks/staff-property";
import { deleteDraft, publishField, staffFieldInAdminMode, staffInAdminMode } from "../source-mode";
import { deleteGuards } from "./storage-guards";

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

// The catalogue's data: in Plektan mode it is read-only (the search texts, «Ексклюзив», the signs and the neighbourhood stay editable).
const content = { create: staffFieldInAdminMode, update: staffFieldInAdminMode };
// Written by the server alone (hooks and the sync).
const serverOnly = { create: () => false, update: () => false };

/** A Plektan code picked from a list with Ukrainian names; the column stays text (`code-select-field.tsx`). */
const codeSelect = (list: "prop_kind" | "repair" | "wall_material" | "housing_class") => ({
  components: { Field: { path: "/features/cms/properties/code-select-field#CodeSelectField", clientProps: { list } } },
});

const placeSelect = (list: "microdistrict" | "metro") => ({
  components: { Field: { path: "/features/cms/properties/place-select-field#PlaceSelectField", clientProps: { list } } },
});

/** A sign of the property: no source knows it, so staff set it in both modes and the sync never writes it. */
const amenityField = (amenity: Amenity, label: string, description: string): Field => ({
  name: AMENITY_COLUMNS[amenity],
  type: "checkbox",
  label,
  required: true,
  defaultValue: false,
  admin: { description, condition: (data) => amenityApplies(amenity, data) },
});

const seoHint = (kind: "title" | "description", limit: number, emptyText: string) => ({
  components: {
    afterInput: [{ path: "/features/cms/seo/seo-hint#SeoHint", clientProps: { kind, limit, emptyText } }],
  },
});

const readOnlyDate = (name: string, label: string): Field => ({
  name,
  type: "date",
  label,
  access: serverOnly,
  admin: { readOnly: true, position: "sidebar", date: { pickerAppearance: "dayAndTime", displayFormat: "dd.MM.yyyy, HH:mm" } },
});

export const Properties: CollectionConfig = {
  slug: "properties",
  labels: { singular: "Об’єкт", plural: "Об’єкти" },
  admin: {
    group: "Нерухомість",
    useAsTitle: "title",
    defaultColumns: ["title", "deal", "property_type", "status"],
    // In Plektan mode there is no «Створити»: the banner says why.
    components: {
      beforeListTable: ["/features/cms/properties/properties-mode-banner#PropertiesModeBanner", ...deleteGuards("property").beforeListTable],
      edit: deleteGuards("property").edit,
    },
  },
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
    {
      name: "mode_note",
      type: "ui",
      label: "Джерело",
      admin: { components: { Field: "/features/cms/properties/property-mode-note#PropertyModeNote" } },
    },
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
      admin: {
        className: "dh-photos-field",
        description: "JPEG, PNG або WebP, до 30 МБ. Великі фото сайт зменшить сам.",
        // A grid in the site order with drag and drop and buttons; Payload's own controls below add photos.
        components: { beforeInput: ["/features/cms/properties/photo-order#PhotoOrder"] },
      },
    },
    {
      type: "row",
      fields: [
        { name: "deal", type: "select", label: "Угода", required: true, options: selectOptions(DEAL_LABELS), access: content },
        { name: "property_type", type: "select", label: "Тип", required: true, options: selectOptions(PROPERTY_TYPE_LABELS), access: content },
        { name: "prop_kind", type: "text", label: "Вид", access: content, admin: codeSelect("prop_kind") },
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
        { name: "repair", type: "text", label: "Ремонт", access: content, admin: codeSelect("repair") },
        { name: "wall_material", type: "text", label: "Матеріал стін", access: content, admin: codeSelect("wall_material") },
        { name: "housing_class", type: "text", label: "Клас житла", access: content, admin: codeSelect("housing_class") },
      ],
    },
    { name: "is_newbuilding", type: "checkbox", label: "Новобудова", required: true, defaultValue: false, access: content },
    amenityField("eoselya", "Підходить під «єОселя»", "Лише продаж квартир і будинків. Перевірте площу, ціну за м² і вік будинку за чинними умовами програми."),
    amenityField("shelter", "Є укриття", "У будинку або на його території."),
    amenityField("backup_power", "Є резервне живлення", "Генератор, акумулятори або інвертор працюють, коли немає світла."),
    {
      type: "row",
      fields: [
        { name: "locality", type: "text", label: "Населений пункт", access: content },
        { name: "district", type: "text", label: "Район", index: true, access: content },
        { name: "microdistrict", type: "text", label: "Мікрорайон", index: true, admin: placeSelect("microdistrict") },
        { name: "metro", type: "text", label: "Найближче метро", index: true, access: content, admin: placeSelect("metro") },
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
      name: "coordinates_note",
      type: "ui",
      label: "Координати",
      admin: { components: { Field: "/features/cms/properties/property-coordinates-note#PropertyCoordinatesNote" } },
    },
    {
      type: "collapsible",
      label: "Для пошукових систем",
      fields: [
        {
          name: "seo_title",
          type: "text",
          label: "Заголовок",
          admin: seoHint(
            "title",
            PROPERTY_LIMITS.seoTitle,
            "Порожньо — заголовок складеться сам: тип, кімнати, площа, район, місто й ціна.",
          ),
        },
        {
          name: "seo_description",
          type: "textarea",
          label: "Опис",
          admin: seoHint(
            "description",
            PROPERTY_LIMITS.seoDescription,
            "Порожньо — опис складеться сам із параметрів об’єкта.",
          ),
        },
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
    {
      name: "publish_check",
      type: "ui",
      label: "Публікація",
      admin: {
        position: "sidebar",
        components: {
          Field: {
            path: "/features/cms/properties/property-publish-check#PropertyPublishCheck",
            clientProps: { soldPageDays: SOLD_PAGE_DAYS },
          },
        },
      },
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
      admin: { position: "sidebar", readOnly: true, date: { pickerAppearance: "dayAndTime", displayFormat: "dd.MM.yyyy, HH:mm" } },
    },
    readOnlyDate("hidden_at", "Знято з сайту"),
    sourceField({ access: serverOnly, admin: { position: "sidebar", readOnly: true } }),
    { name: "external_id", type: "text", label: "Номер у Plektan", access: serverOnly, admin: { position: "sidebar", readOnly: true } },
    readOnlyDate("source_updated_at", "Змінено в Plektan"),
    readOnlyDate("synced_at", "Отримано з Plektan"),
    {
      name: "raw",
      type: "json",
      label: "Відповідь Plektan",
      access: { ...staffRead, ...serverOnly },
      // Only properties from Plektan have it.
      admin: { readOnly: true, condition: (data) => data.raw !== null && data.raw !== undefined },
    },
  ],
};
