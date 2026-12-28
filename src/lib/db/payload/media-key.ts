import "server-only";
import { readR2Config } from "@/payload/storage";

/** The parts of an upload document (or of one of its sizes) a URL is made of. */
export type MediaFile = { filename?: string | null; url?: string | null };

/**
 * What the site stores as a «photo key» and feeds to `photoUrl()`: the R2 object key (`<prefix>/<filename>`) when the
 * files are in R2 and it has a public URL, else Payload's own file URL (`/api/cms/<collection>/file/<name>`).
 */
export const mediaKey = (file: MediaFile, prefix: string | null | undefined): string | null => {
  if (!file.filename) return null;
  const publicR2 = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "") !== "" && readR2Config() !== null;
  if (publicR2) return prefix ? `${prefix}/${file.filename}` : file.filename;
  return file.url ?? null;
};
