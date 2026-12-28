import { randomBytes } from "node:crypto";
import path from "node:path";
import { APIError, type CollectionBeforeOperationHook, type CollectionBeforeValidateHook, type ImageSize, type UploadConfig } from "payload";

import { isStaffUser } from "../access";
import { getMediaDir } from "../storage";

/** The widths of today's R2 objects. Never upscaled: a narrower photo keeps its own width. */
export const PHOTO_WIDTHS = [480, 960, 1600] as const;

/** `context` flag of server code that brings the file data itself (the demo seed). REST requests can't set it. */
export const PREPARED_UPLOAD = "preparedUpload";

/** A new media row needs a file; only server code with `PREPARED_UPLOAD` may bring one that is already stored. */
export const requireFile: CollectionBeforeValidateHook = ({ data, operation, req }) => {
  if (operation === "create" && !req.file && !req.context[PREPARED_UPLOAD]) {
    throw new APIError("Додайте файл", 400, undefined, true);
  }
  return data;
};

/**
 * A file uploaded by staff is stored under a random name, as the sync does: camera names don't become public URLs, and
 * a name freed by a delete is never reused (R2 objects are cached for a long time).
 */
export const nameUploadByToken: CollectionBeforeOperationHook = ({ args, req }) => {
  if (req.file && isStaffUser(req.user)) req.file.name = `${randomBytes(5).toString("hex")}${path.extname(req.file.name).toLowerCase()}`;
  return args;
};

const WEBP = { format: "webp", options: { quality: 80 } } as const;

/**
 * For files the app serves itself (no public R2, or R2 without a public URL). A file is never rewritten under the same
 * name (staff uploads get a random one, sync and seed derive it from the photo's source), so it can be cached for a
 * year. 404 and 500 answers don't pass through here.
 */
export const cacheFileResponses: NonNullable<UploadConfig["modifyResponseHeaders"]> = ({ headers }) => {
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return headers;
};

const sizeFor = (width: number): ImageSize => ({
  name: `w${width}`,
  width,
  withoutEnlargement: true,
  formatOptions: WEBP,
  // `<token>-<real width>.webp`, the key layout the sync and the admin use today.
  generateImageName: ({ originalName, width: realWidth, extension }) => `${originalName}-${realWidth}.${extension}`,
});

/** WebP copies made on upload by sharp; the stored original is WebP too, at most 1600 px wide. */
export const imageUpload = (collection: string): UploadConfig => ({
  staticDir: getMediaDir(collection),
  // Checked by `requireFile` instead.
  filesRequiredOnCreate: false,
  mimeTypes: ["image/webp", "image/jpeg", "image/png"],
  crop: false,
  focalPoint: false,
  formatOptions: WEBP,
  resizeOptions: { width: 1600, withoutEnlargement: true },
  imageSizes: PHOTO_WIDTHS.map(sizeFor),
  adminThumbnail: "w480",
  modifyResponseHeaders: cacheFileResponses,
});
