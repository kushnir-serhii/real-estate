import "server-only";
import { DEMO_VISITOR } from "./visitor-session";
import { getDemoStore } from "./store";
import type { DemoVisitor } from "./store";

/**
 * The demo visitor accounts (spec 019): a record in the in-memory store, the stand-in for an `auth.users` row plus
 * «this process knows the visitor's favourites». Memory is per process (per instance on a public demo), so a
 * visitor whose cookie is valid but who has no record here is still accepted by the session check; the favourites
 * driver then answers «no record» and the client sends its own list back.
 */

export const findVisitor = (userId: string): DemoVisitor | undefined =>
  getDemoStore().visitors.find((visitor) => visitor.userId === userId);

/** The session version of a known visitor; null when this process has no record of them. */
export const getVisitorSessionVersion = (userId: string): number | null => findVisitor(userId)?.sessionVersion ?? null;

/** The demo Google sign-in: opens the demo account, creating it (empty) when this process has none. */
export const signInDemoVisitor = (): DemoVisitor => {
  const store = getDemoStore();
  const existing = findVisitor(DEMO_VISITOR.userId);
  if (existing) return { ...existing };
  const created: DemoVisitor = { ...DEMO_VISITOR, sessionVersion: 0 };
  store.visitors.push(created);
  return { ...created };
};

/** A record for a visitor this process hasn't seen (their cookie came from another instance); keeps `merge` working. */
export const ensureVisitorRecord = (userId: string): void => {
  if (findVisitor(userId)) return;
  getDemoStore().visitors.push({ userId, email: "", name: "", sessionVersion: 0 });
};

/** «Sign out everywhere»: every cookie issued so far stops working. A no-op for an unknown visitor. */
export const bumpVisitorSessionVersion = (userId: string): void => {
  const visitor = findVisitor(userId);
  if (visitor) visitor.sessionVersion += 1;
};

/** Delete account: the record and the favourites go; the next demo sign-in creates a new empty account. */
export const deleteVisitor = (userId: string): void => {
  const store = getDemoStore();
  store.visitors = store.visitors.filter((visitor) => visitor.userId !== userId);
  store.favorites = store.favorites.filter((row) => row.user_id !== userId);
};
