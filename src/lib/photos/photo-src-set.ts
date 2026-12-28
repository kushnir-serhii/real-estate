import { resizedPhotoUrl } from "./cloudflare-image";
import { photoUrl } from "./photo-url";

/** Valid `[width, key]` pairs of a photo's `sizes` json (`{ "<width>": "<r2 key>" }`), narrowest first. */
const sizeEntries = (sizes: unknown): (readonly [number, string])[] => {
  if (typeof sizes !== "object" || sizes === null || Array.isArray(sizes)) return [];
  return Object.entries(sizes)
    .map(([width, key]) => [Number(width), key] as const)
    .filter((e): e is readonly [number, string] => Number.isInteger(e[0]) && e[0] > 0 && typeof e[1] === "string")
    .sort((a, b) => a[0] - b[0]);
};

/**
 * `srcset` from the stored sizes, or undefined when there are none (the original `src` is used). With the Cloudflare
 * loader on, every width is resized from the widest stored file.
 */
export const photoSrcSet = (sizes: unknown): string | undefined => {
  const entries = sizeEntries(sizes);
  const widest = entries.at(-1);
  if (!widest) return undefined;
  return entries
    .map(([w, key]) => {
      const own = photoUrl(key);
      const resized = resizedPhotoUrl(photoUrl(widest[1]), w);
      // Not an R2 photo, or the loader is off: the stored size itself.
      return `${resized.startsWith("/cdn-cgi/") ? resized : own} ${w}w`;
    })
    .join(", ");
};

/** URL of the widest stored size, falling back to the original key. */
export const largestPhotoUrl = (photo: { r2_key: string; sizes: unknown }): string => {
  const entries = sizeEntries(photo.sizes);
  const widest = entries.at(-1);
  return photoUrl(widest ? widest[1] : photo.r2_key);
};

/** URL of the narrowest stored size (thumbnails), falling back to the original key. */
export const smallestPhotoUrl = (photo: { r2_key: string; sizes: unknown }): string => {
  const narrowest = sizeEntries(photo.sizes)[0];
  return narrowest ? resizedPhotoUrl(photoUrl(narrowest[1]), narrowest[0]) : photoUrl(photo.r2_key);
};
