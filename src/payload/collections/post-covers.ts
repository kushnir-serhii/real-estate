import type { CollectionConfig } from "payload";

import { staffOnly, staffOr } from "../access";
import { imageUpload, nameUploadByToken, requireFile } from "./image-upload";
import { deleteGuards } from "./storage-guards";

/** Blog cover files. The description of a cover is on the post (`posts.cover_alt`). */
export const PostCovers: CollectionConfig = {
  slug: "post-covers",
  labels: { singular: "Обкладинка статті", plural: "Обкладинки статей" },
  admin: { group: "Сайт", defaultColumns: ["filename", "post"], components: deleteGuards("media") },
  access: {
    create: staffOnly,
    read: staffOr({ "post.status": { equals: "published" } }),
    update: staffOnly,
    delete: staffOnly,
  },
  upload: imageUpload("post-covers"),
  hooks: { beforeOperation: [nameUploadByToken], beforeValidate: [requireFile] },
  fields: [
    {
      name: "post",
      type: "relationship",
      relationTo: "posts",
      label: "Стаття",
      index: true,
      admin: { readOnly: true, description: "Заповнюється, коли обкладинку додають у статтю." },
    },
  ],
};
