import "server-only";
import { loadByDriver } from "@/lib/data-driver";
import type { UserFavoritesDriver } from "./driver-types";

export { USER_FAVORITES_MAX } from "./user-favorites-values";

/**
 * A signed-in visitor's saved properties (spec 019). Not cached: they are per visitor and change on every heart.
 * Callers pass the `userId` of `getUserSession()`; the Supabase driver also runs under that user's session, so
 * RLS is the last line. Ids come back newest first. `null` (demo driver only) means «this process has no record
 * of the visitor's list»: answer the client with `ids: null` so it sends its own list back (merge).
 */
const loadDriver = (): Promise<UserFavoritesDriver> =>
  loadByDriver<UserFavoritesDriver>({
    demo: async () => (await import("@/lib/demo/db/user-favorites")).demoUserFavoritesDriver,
    supabase: async () => (await import("@/lib/db/supabase/user-favorites")).supabaseUserFavoritesDriver,
    payload: async () => (await import("@/lib/db/payload/user-favorites")).payloadUserFavoritesDriver,
  });

export const listUserFavorites = async (userId: string): Promise<string[] | null> =>
  (await loadDriver()).fetchUserFavorites(userId);

/** Saves the property as the newest one; at the cap the oldest is dropped. Already saved: unchanged. Unknown property: skipped. */
export const addUserFavorite = async (userId: string, propertyId: string): Promise<string[] | null> =>
  (await loadDriver()).addUserFavorite(userId, propertyId);

export const removeUserFavorite = async (userId: string, propertyId: string): Promise<string[] | null> =>
  (await loadDriver()).removeUserFavorite(userId, propertyId);

/**
 * The union of the account list and the browser list (sign-in): ids already in the account keep their place, the
 * browser's other ids go in front in the browser's order, duplicates are ignored, invalid or unknown ids skipped,
 * and past 100 the oldest are dropped. Returns the resulting list.
 */
export const mergeUserFavorites = async (userId: string, browserIds: readonly string[]): Promise<string[]> =>
  (await loadDriver()).mergeUserFavorites(userId, browserIds);
