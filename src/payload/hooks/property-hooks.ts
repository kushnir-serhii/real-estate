import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionBeforeDeleteHook } from "payload";

/** The SQL triggers and `on delete cascade` rules of `properties`, as Payload hooks. */

type HiddenAtInput = {
  operation: "create" | "update";
  status: unknown;
  previousStatus: unknown;
  publishedAt: unknown;
  hiddenAt: string | null | undefined;
  now: string;
};

/**
 * When a property left the site (`set_property_hidden_at`): the public «sold» page lives 7 days from it. A draft that
 * was never published has no date. `undefined` = leave the field as it is.
 */
export const nextHiddenAt = ({ operation, status, previousStatus, publishedAt, hiddenAt, now }: HiddenAtInput) => {
  if (operation === "create") {
    if (status === "published" || !publishedAt) return null;
    return hiddenAt ?? now;
  }
  if (status === previousStatus) return undefined;
  return status === "hidden" && publishedAt ? now : null;
};

export const setHiddenAt: CollectionBeforeChangeHook = ({ data, operation, originalDoc }) => {
  const hiddenAt = nextHiddenAt({
    operation,
    status: data.status ?? originalDoc?.status ?? "hidden",
    previousStatus: originalDoc?.status,
    publishedAt: data.published_at === undefined ? originalDoc?.published_at : data.published_at,
    hiddenAt: data.hidden_at,
    now: new Date().toISOString(),
  });
  return hiddenAt === undefined ? data : { ...data, hidden_at: hiddenAt };
};

/** Saved items and photos go with their property (`on delete cascade`). The other links become empty. */
export const deletePropertyChildren: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: "favorites", where: { property: { equals: id } }, req });
  await req.payload.delete({ collection: "property-photos", where: { property: { equals: id } }, req });
};

export const linkPropertyPhotos: CollectionAfterChangeHook = async ({ doc, req }) => {
  await linkOwnedMedia({ collection: "property-photos", field: "property", ownerId: doc.id, media: doc.photos, req });
  return doc;
};

type LinkArgs = {
  collection: "property-photos" | "post-covers";
  field: "property" | "post";
  ownerId: string;
  media: unknown;
  req: Parameters<CollectionAfterChangeHook>[0]["req"];
};

const idOf = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "id" in value && typeof value.id === "string") return value.id;
  return null;
};

/**
 * The owner's field is the truth (and the order); each media doc carries a back-link, which decides who may see the
 * file: an image attached to nothing is staff-only.
 */
export const linkOwnedMedia = async ({ collection, field, ownerId, media, req }: LinkArgs): Promise<void> => {
  if (media === undefined) return;
  const ids = (Array.isArray(media) ? media : [media]).map(idOf).filter((id): id is string => id !== null);
  await req.payload.update({
    collection,
    where: { and: [{ [field]: { equals: ownerId } }, ...(ids.length > 0 ? [{ id: { not_in: ids } }] : [])] },
    data: { [field]: null },
    depth: 0,
    req,
  });
  if (ids.length === 0) return;
  await req.payload.update({
    collection,
    where: { and: [{ id: { in: ids } }, { or: [{ [field]: { exists: false } }, { [field]: { not_equals: ownerId } }] }] },
    data: { [field]: ownerId },
    depth: 0,
    req,
  });
};
