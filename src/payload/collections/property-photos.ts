import type { Access, CollectionConfig, Where } from "payload";

import { SOLD_PAGE_MS } from "../../lib/db/property-query";
import { isStaffUser, staffField } from "../access";
import { staffInAdminMode } from "../source-mode";
import { imageUpload, nameUploadByToken, requireFile } from "./image-upload";
import { deleteGuards } from "./storage-guards";

/** Photos of published properties and, for the «sold» page, of ones hidden less than 7 days ago. */
const staffOrVisible: Access = ({ req }) => {
  if (isStaffUser(req.user)) return true;
  const sold: Where = {
    and: [
      { "property.status": { equals: "hidden" } },
      { "property.hidden_at": { greater_than: new Date(Date.now() - SOLD_PAGE_MS).toISOString() } },
    ],
  };
  return { or: [{ "property.status": { equals: "published" } }, sold] };
};

/** Photo files. The order is on the property (`properties.photos`); `property` here follows it. */
export const PropertyPhotos: CollectionConfig = {
  slug: "property-photos",
  labels: { singular: "Фото об’єкта", plural: "Фото об’єктів" },
  admin: { group: "Нерухомість", defaultColumns: ["filename", "property", "alt"], components: deleteGuards("media") },
  access: {
    create: staffInAdminMode,
    read: staffOrVisible,
    update: staffInAdminMode,
    delete: staffInAdminMode,
  },
  upload: imageUpload("property-photos"),
  hooks: { beforeOperation: [nameUploadByToken], beforeValidate: [requireFile] },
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
