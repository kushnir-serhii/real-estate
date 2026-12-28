/**
 * Public URL of a stored photo.
 * - Absolute `http(s)` values (externally hosted photos) are returned as is.
 * - `/api/cms/…` values (files the CMS serves itself, without public R2) are returned as is.
 * - With `NEXT_PUBLIC_R2_PUBLIC_URL` set: `<base>/<key>` (R2).
 * - Base empty: a file of `public/` (the seed's `placeholders/…`).
 */
export const photoUrl = (key: string): string => {
  if (/^https?:\/\//i.test(key) || key.startsWith("/api/cms/")) return key;
  const base = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
};
