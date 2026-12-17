/**
 * The browser's saved ids travel to `/auth/callback` in a short-lived `httpOnly` cookie `dh_merge` (spec 019): the
 * Google round-trip is a redirect chain, so the list can't ride in a form body. Cookies are limited to ~4 KB, and
 * 100 uuids written out are ~3.7 KB, so they are packed: the 32 hex digits of each uuid without dashes, joined
 * without a separator (fixed width), 3,200 characters for 100. At most `MAX_MERGE_IDS` ids are ever kept.
 * Pure and client-safe.
 */
export const MERGE_COOKIE = "dh_merge";
/** Only the callback reads it. */
export const MERGE_COOKIE_PATH = "/auth";
export const MERGE_COOKIE_MAX_AGE_S = 10 * 60;
export const MAX_MERGE_IDS = 100;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PACKED_PATTERN = /^[0-9a-f]*$/;
const HEX_PER_ID = 32;

/** Valid, unique ids from any list (first `MAX_MERGE_IDS`), as lowercase uuids. */
export const cleanMergeIds = (ids: readonly unknown[]): string[] => {
  const seen = new Set<string>();
  for (const id of ids) {
    if (typeof id === "string" && UUID_PATTERN.test(id)) seen.add(id.toLowerCase());
    if (seen.size >= MAX_MERGE_IDS) break;
  }
  return [...seen];
};

/** The ids of the hidden form field: a comma-separated list; anything over a sane length is ignored. */
export const parseMergeField = (raw: unknown): string[] => {
  if (typeof raw !== "string" || raw.length > MAX_MERGE_IDS * 40) return [];
  return cleanMergeIds(raw.split(","));
};

export const packMergeIds = (ids: readonly string[]): string => cleanMergeIds(ids).map((id) => id.replaceAll("-", "")).join("");

export const unpackMergeIds = (value: string | undefined | null): string[] => {
  if (!value || value.length % HEX_PER_ID !== 0 || value.length > MAX_MERGE_IDS * HEX_PER_ID || !PACKED_PATTERN.test(value)) return [];
  const ids: string[] = [];
  for (let at = 0; at < value.length; at += HEX_PER_ID) {
    const hex = value.slice(at, at + HEX_PER_ID);
    ids.push(`${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`);
  }
  return cleanMergeIds(ids);
};
