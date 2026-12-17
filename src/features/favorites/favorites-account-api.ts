/**
 * The calls of the favourites store to `/api/account/favorites` (spec 019). Light on purpose (no zod): the store ships in the
 * header of every page. Every call answers `{ ok: true, ids }` (`ids: null` = the server has no record of the list, send
 * yours with `mergeAccountFavorites`) or `{ ok: false, unauthorized }` (401 = the session is gone).
 */
export type AccountCall = { ok: true; ids: string[] | null } | { ok: false; unauthorized: boolean };

const BASE = "/api/account/favorites";
const TIMEOUT_MS = 15_000;

const parseIds = (json: unknown): string[] | null | undefined => {
  if (typeof json !== "object" || json === null || !("ids" in json)) return undefined;
  const ids = json.ids;
  if (ids === null) return null;
  return Array.isArray(ids) && ids.every((id) => typeof id === "string") ? ids : undefined;
};

const call = async (url: string, init: RequestInit): Promise<AccountCall> => {
  try {
    const response = await fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401) return { ok: false, unauthorized: true };
    if (!response.ok) return { ok: false, unauthorized: false };
    const ids = parseIds(await response.json());
    return ids === undefined ? { ok: false, unauthorized: false } : { ok: true, ids };
  } catch {
    // Offline, timed out, or not JSON.
    return { ok: false, unauthorized: false };
  }
};

export const loadAccountFavorites = (): Promise<AccountCall> => call(BASE, { method: "GET" });

export const addAccountFavorite = (id: string): Promise<AccountCall> => call(`${BASE}/${id}`, { method: "POST", keepalive: true });

export const removeAccountFavorite = (id: string): Promise<AccountCall> => call(`${BASE}/${id}`, { method: "DELETE", keepalive: true });

export const mergeAccountFavorites = (ids: readonly string[]): Promise<AccountCall> =>
  call(BASE, { method: "POST", body: JSON.stringify({ ids }) });
