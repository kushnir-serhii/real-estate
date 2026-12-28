import "server-only";
import type { UserFavoritesDriver } from "../driver-types";
import { isUuid, newBrowserIds, USER_FAVORITES_MAX } from "../user-favorites-values";
import { getCms, idOf } from "./client";
import { ensureVisitorRecord, findVisitor } from "./visitors";

/**
 * Every statement on `favorites` runs as that customer (`overrideAccess: false`), so the collection's access rules are
 * the guard, as RLS was. Like the demo driver, a visitor without an account record is answered with `null`.
 */

type Row = { id: string; propertyId: string; createdAt: string };

const asCustomer = (userId: string) =>
  ({ overrideAccess: false, user: { id: userId, collection: "customers" as const, email: "" }, depth: 0 }) as const;

/** Newest first; ties broken by property id so the order is stable. */
const readRows = async (userId: string): Promise<Row[]> => {
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "favorites",
    where: { customer: { equals: userId } },
    sort: ["-createdAt", "property"],
    limit: USER_FAVORITES_MAX,
    ...asCustomer(userId),
  });
  return docs.map((doc) => ({ id: doc.id, propertyId: idOf(doc.property) ?? "", createdAt: doc.createdAt }));
};

const ids = (rows: readonly Row[]): string[] => rows.map((row) => row.propertyId);

/** Which of these properties exist, in any state (a draft stays saved, it just isn't joined). */
const existingIds = async (propertyIds: readonly string[]): Promise<Set<string>> => {
  if (propertyIds.length === 0) return new Set();
  const cms = await getCms();
  const { docs } = await cms.find({
    collection: "properties",
    where: { id: { in: [...propertyIds] } },
    select: {},
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  return new Set(docs.map((doc) => doc.id));
};

const remove = async (userId: string, rows: readonly Row[]): Promise<void> => {
  if (rows.length === 0) return;
  const cms = await getCms();
  await cms.delete({ collection: "favorites", where: { id: { in: rows.map((row) => row.id) } }, ...asCustomer(userId) });
};

const insert = async (userId: string, propertyId: string, createdAt: number): Promise<void> => {
  const cms = await getCms();
  try {
    await cms.create({
      collection: "favorites",
      data: { customer: userId, property: propertyId, createdAt: new Date(createdAt).toISOString() },
      ...asCustomer(userId),
    });
  } catch (error) {
    // Already saved (a parallel add; the pair is unique) is not a failure.
    if (!ids(await readRows(userId)).includes(propertyId)) throw error;
  }
};

export const payloadUserFavoritesDriver: UserFavoritesDriver = {
  fetchUserFavorites: async (userId) => ((await findVisitor(userId)) ? ids(await readRows(userId)) : null),

  addUserFavorite: async (userId, propertyId) => {
    if (!(await findVisitor(userId))) return null;
    const rows = await readRows(userId);
    if (isUuid(propertyId) && !ids(rows).includes(propertyId) && (await existingIds([propertyId])).has(propertyId)) {
      // At the cap the oldest goes first: the collection refuses the 101st.
      await remove(userId, rows.slice(USER_FAVORITES_MAX - 1));
      const newest = rows[0] ? Date.parse(rows[0].createdAt) + 1 : 0;
      await insert(userId, propertyId, Math.max(Date.now(), newest));
    }
    return ids(await readRows(userId));
  },

  removeUserFavorite: async (userId, propertyId) => {
    if (!(await findVisitor(userId))) return null;
    await remove(
      userId,
      (await readRows(userId)).filter((row) => row.propertyId === propertyId),
    );
    return ids(await readRows(userId));
  },

  mergeUserFavorites: async (userId, browserIds) => {
    await ensureVisitorRecord(userId);
    const rows = await readRows(userId);
    const candidates = newBrowserIds(ids(rows), browserIds);
    const known = await existingIds(candidates);
    const fresh = candidates.filter((id) => known.has(id));
    const overflow = rows.length + fresh.length - USER_FAVORITES_MAX;
    if (overflow > 0) await remove(userId, rows.slice(rows.length - overflow));
    // Distinct timestamps keep the browser's order (first = newest) and put all of it ahead of the account's own.
    const base = Math.max(Date.now(), rows[0] ? Date.parse(rows[0].createdAt) + 1000 : 0);
    for (const [index, propertyId] of fresh.entries()) await insert(userId, propertyId, base - index);
    return ids(await readRows(userId));
  },
};
