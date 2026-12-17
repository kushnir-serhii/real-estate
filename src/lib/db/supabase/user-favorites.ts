import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { UserFavoritesDriver } from "../driver-types";
import { isUuid, newBrowserIds, USER_FAVORITES_MAX } from "../user-favorites-values";

type Client = SupabaseClient<Database>;
type Row = { property_id: string; created_at: string };

/** Postgres codes that mean «skip this one»: the property is gone (foreign key) or already saved (a parallel add). */
const SKIPPABLE = new Set(["23503", "23505"]);

const fail = (what: string, message: string): never => {
  throw new Error(`${what} failed: ${message}`);
};

/** Newest first; ties broken by id so the order is stable. */
const readRows = async (client: Client, userId: string): Promise<Row[]> => {
  const { data, error } = await client
    .from("favorites")
    .select("property_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("property_id", { ascending: true })
    .limit(USER_FAVORITES_MAX);
  if (error) return fail("fetchUserFavorites", error.message);
  return data;
};

/**
 * Saves `propertyId` at `position` of `rows` (kept in step with the table). At the cap the oldest row is deleted
 * first, then the new one inserted (the trigger would refuse the other order); when the insert is skipped (the
 * property doesn't exist) the oldest is put back.
 */
const insertAt = async (
  client: Client,
  userId: string,
  rows: Row[],
  propertyId: string,
  position: number,
  createdAt?: string,
): Promise<boolean> => {
  let evicted: Row | undefined;
  if (rows.length >= USER_FAVORITES_MAX) {
    evicted = rows[rows.length - 1];
    const { error } = await client.from("favorites").delete().eq("user_id", userId).eq("property_id", evicted.property_id);
    if (error) fail("addUserFavorite", error.message);
  }
  const { error } = await client
    .from("favorites")
    .insert({ user_id: userId, property_id: propertyId, ...(createdAt ? { created_at: createdAt } : {}) });
  if (error) {
    if (evicted) {
      const restored = await client
        .from("favorites")
        .insert({ user_id: userId, property_id: evicted.property_id, created_at: evicted.created_at });
      if (restored.error) fail("addUserFavorite (restore)", restored.error.message);
    }
    if (SKIPPABLE.has(error.code)) return false;
    return fail("addUserFavorite", error.message);
  }
  if (evicted) rows.pop();
  rows.splice(position, 0, { property_id: propertyId, created_at: createdAt ?? new Date().toISOString() });
  return true;
};

const ids = (rows: readonly Row[]): string[] => rows.map((row) => row.property_id);

/**
 * The Supabase driver. `getClient` returns the signed-in visitor's client (anon key + their session), so every
 * statement runs under RLS (`user_id = auth.uid()`); the service role is never used here. The default factory is
 * the cookie-based server client; the contract tests inject a client signed in as a throwaway user.
 */
export const createSupabaseUserFavoritesDriver = (getClient: () => Promise<Client>): UserFavoritesDriver => ({
  fetchUserFavorites: async (userId) => ids(await readRows(await getClient(), userId)),

  addUserFavorite: async (userId, propertyId) => {
    const client = await getClient();
    const rows = await readRows(client, userId);
    if (isUuid(propertyId) && !rows.some((row) => row.property_id === propertyId)) {
      await insertAt(client, userId, rows, propertyId, 0);
    }
    return ids(await readRows(client, userId));
  },

  removeUserFavorite: async (userId, propertyId) => {
    const client = await getClient();
    const { error } = await client.from("favorites").delete().eq("user_id", userId).eq("property_id", propertyId);
    if (error) fail("removeUserFavorite", error.message);
    return ids(await readRows(client, userId));
  },

  mergeUserFavorites: async (userId, browserIds) => {
    const client = await getClient();
    const rows = await readRows(client, userId);
    const fresh = newBrowserIds(ids(rows), browserIds);
    // Distinct timestamps keep the browser's order (first = newest) and put all of it ahead of the account's own.
    const base = Math.max(Date.now(), rows.length > 0 ? Date.parse(rows[0].created_at) + 1000 : 0);
    let position = 0;
    for (const [index, propertyId] of fresh.entries()) {
      // Only a saved id moves the insert position on; a skipped one (unknown property) leaves the rows as they were.
      if (await insertAt(client, userId, rows, propertyId, position, new Date(base - index).toISOString())) position += 1;
    }
    return ids(await readRows(client, userId));
  },
});

const getServerClient = async (): Promise<Client> => (await import("@/lib/supabase/server")).createClient();

export const supabaseUserFavoritesDriver = createSupabaseUserFavoritesDriver(getServerClient);
