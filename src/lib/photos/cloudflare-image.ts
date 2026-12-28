/**
 * Optional Cloudflare Image Transformations (`NEXT_PUBLIC_IMAGE_LOADER=cloudflare`, inlined at build time). Off by
 * default: the site then serves the sizes made on upload. Only photos in the public R2 bucket are rewritten; CMS files,
 * demo placeholders and external URLs stay as they are. The path is served by Cloudflare on the site's own zone.
 */

const QUALITY = 80;

const isEnabled = (): boolean => process.env.NEXT_PUBLIC_IMAGE_LOADER === "cloudflare";

export const resizedPhotoUrl = (url: string, width: number): string => {
  const r2 = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
  if (!isEnabled() || r2 === "" || !url.startsWith(`${r2}/`)) return url;
  return `/cdn-cgi/image/width=${width},quality=${QUALITY},format=auto/${url}`;
};
