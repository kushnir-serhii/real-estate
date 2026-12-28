import { DEMO_UPLOAD_PREFIX } from "./photo-keys";

/**
 * Public URL of a stored photo.
 * - Absolute `http(s)` values (legacy / externally hosted agent photos) are returned as is.
 * - With `NEXT_PUBLIC_R2_PUBLIC_URL` set: `<base>/<key>` (R2).
 * - `/api/cms/…` values (files the CMS serves itself, `payload` driver without public R2) are returned as is.
 * - Keys under `demo-uploads/` (photos uploaded in demo mode, kept in memory) come from `/api/demo/photos/`.
 * - Base empty (local dev): the seed's `placeholders/…` keys come from `public/`, every other key
 *   from `public/r2-local/` where the sync's R2 fixture mode writes. Keys stay identical to production.
 */
export const photoUrl = (key: string): string => {
  if (/^https?:\/\//i.test(key) || key.startsWith("/api/cms/")) return key;
  const base = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  const path = key.replace(/^\/+/, "");
  if (path.startsWith(DEMO_UPLOAD_PREFIX)) return `/api/demo/photos/${path.slice(DEMO_UPLOAD_PREFIX.length)}`;
  if (base === "") return path.startsWith("placeholders/") ? `/${path}` : `/r2-local/${path}`;
  return `${base}/${path}`;
};
