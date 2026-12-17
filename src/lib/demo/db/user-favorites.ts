import "server-only";
import type { UserFavoritesDriver } from "@/lib/db/driver-types";
import { isUuid, newBrowserIds, USER_FAVORITES_MAX } from "@/lib/db/user-favorites-values";
import { getDemoStore } from "../store";
import type { DemoData } from "../store";
import { ensureVisitorRecord, findVisitor } from "../visitors";

type FavoriteRow = DemoData["favorites"][number];

/**
 * The demo side of `favorites`: rows in the store, behaving like the table under RLS. A property deleted from the
 * store drops out at read time (the stand-in for `on delete cascade`). Only a visitor this process knows has a
 * list; for anyone else the reads answer `null` (see `UserFavoritesDriver`).
 */

const propertyExists = (store: DemoData, propertyId: string): boolean => store.properties.some((property) => property.id === propertyId);

/** The visitor's rows, newest first (ties: the later one in the array is newer). Rows of deleted properties are pruned. */
const rowsOf = (store: DemoData, userId: string): FavoriteRow[] => {
  store.favorites = store.favorites.filter((row) => row.user_id !== userId || propertyExists(store, row.property_id));
  return store.favorites
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.user_id === userId)
    .sort((a, b) => b.row.created_at.localeCompare(a.row.created_at) || b.index - a.index)
    .map(({ row }) => row);
};

const ids = (rows: readonly FavoriteRow[]): string[] => rows.map((row) => row.property_id);

const insertRow = (store: DemoData, userId: string, propertyId: string, createdAt: string): void => {
  const rows = rowsOf(store, userId);
  if (rows.length >= USER_FAVORITES_MAX) {
    const oldest = rows[rows.length - 1];
    store.favorites = store.favorites.filter((row) => row !== oldest);
  }
  store.favorites.push({ user_id: userId, property_id: propertyId, created_at: createdAt });
};

const fetchUserFavorites: UserFavoritesDriver["fetchUserFavorites"] = async (userId) => {
  if (!findVisitor(userId)) return null;
  return ids(rowsOf(getDemoStore(), userId));
};

const addUserFavorite: UserFavoritesDriver["addUserFavorite"] = async (userId, propertyId) => {
  if (!findVisitor(userId)) return null;
  const store = getDemoStore();
  const rows = rowsOf(store, userId);
  if (isUuid(propertyId) && propertyExists(store, propertyId) && !rows.some((row) => row.property_id === propertyId)) {
    const newest = rows.length > 0 ? Date.parse(rows[0].created_at) + 1 : 0;
    insertRow(store, userId, propertyId, new Date(Math.max(Date.now(), newest)).toISOString());
  }
  return ids(rowsOf(store, userId));
};

const removeUserFavorite: UserFavoritesDriver["removeUserFavorite"] = async (userId, propertyId) => {
  if (!findVisitor(userId)) return null;
  const store = getDemoStore();
  store.favorites = store.favorites.filter((row) => !(row.user_id === userId && row.property_id === propertyId));
  return ids(rowsOf(store, userId));
};

const mergeUserFavorites: UserFavoritesDriver["mergeUserFavorites"] = async (userId, browserIds) => {
  ensureVisitorRecord(userId);
  const store = getDemoStore();
  const rows = rowsOf(store, userId);
  const fresh = newBrowserIds(ids(rows), browserIds).filter((propertyId) => propertyExists(store, propertyId));
  const base = Math.max(Date.now(), rows.length > 0 ? Date.parse(rows[0].created_at) + 1000 : 0);
  for (const [index, propertyId] of fresh.entries()) {
    // Same timestamps as the Supabase driver: the browser's first id is the newest.
    insertRow(store, userId, propertyId, new Date(base - index).toISOString());
  }
  return ids(rowsOf(store, userId));
};

export const demoUserFavoritesDriver: UserFavoritesDriver = {
  fetchUserFavorites,
  addUserFavorite,
  removeUserFavorite,
  mergeUserFavorites,
};
