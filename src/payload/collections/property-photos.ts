import type { CollectionConfig } from "payload";

import { staffField, staffOnly, staffOr } from "../access";
import { imageUpload, requireFile } from "./image-upload";

/** Photo files. The order is on the property (`properties.photos`); `property` here follows it. */
export const PropertyPhotos: CollectionConfig = {
  slug: "property-photos",
  labels: { singular: "Фото об’єкта", plural: "Фото об’єктів" },
  admin: { group: "Нерухомість", defaultColumns: ["filename", "property", "alt"] },
  access: {
    create: staffOnly,
    read: staffOr({ "property.status": { equals: "published" } }),
    update: staffOnly,
    delete: staffOnly,
  },
  upload: imageUpload("property-photos"),
  hooks: { beforeValidate: [requireFile] },
  fields: [
    { name: "alt", type: "text", label: "Опис фото" },
    {
      name: "property",
      type: "relationship",
      relationTo: "properties",
      label: "Об’єкт",
      index: true,
      admin: { readOnly: true, description: "Заповнюється, коли фото додають в об’єкт." },
    },
    { name: "source_url", type: "text", label: "Адреса в Plektan", access: { read: staffField }, admin: { readOnly: true } },
  ],
};
