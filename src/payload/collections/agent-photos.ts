import type { CollectionConfig } from "payload";

import { anyone, staffField, staffOnly } from "../access";
import { cacheFileResponses, nameUploadByToken, requireFile } from "./image-upload";
import { getMediaDir } from "../storage";
import { deleteGuards } from "./storage-guards";

/** Agent portraits: uploaded by staff, or copied from Plektan by the sync (`source_url`). One WebP, 256 px wide. */
export const AgentPhotos: CollectionConfig = {
  slug: "agent-photos",
  labels: { singular: "Фото агента", plural: "Фото агентів" },
  admin: { group: "Нерухомість", defaultColumns: ["filename", "updatedAt"], components: deleteGuards("media") },
  access: { create: staffOnly, read: anyone, update: staffOnly, delete: staffOnly },
  upload: {
    staticDir: getMediaDir("agent-photos"),
    // Checked by `requireFile` instead.
    filesRequiredOnCreate: false,
    mimeTypes: ["image/webp", "image/jpeg", "image/png"],
    crop: false,
    focalPoint: false,
    formatOptions: { format: "webp", options: { quality: 80 } },
    resizeOptions: { width: 256, withoutEnlargement: true },
    modifyResponseHeaders: cacheFileResponses,
  },
  hooks: { beforeOperation: [nameUploadByToken], beforeValidate: [requireFile] },
  fields: [
    { name: "source_url", type: "text", label: "Адреса в Plektan", access: { read: staffField }, admin: { readOnly: true, hidden: true } },
  ],
};
