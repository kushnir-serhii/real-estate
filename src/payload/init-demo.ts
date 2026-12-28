import type { SQLiteAdapter } from "@payloadcms/db-sqlite";
import type { Payload } from "payload";

import { DEMO_ADMIN } from "../lib/demo/session";
import { withInitLock } from "./init-lock";
import { seedDemoData } from "./seed";
import { getDataDir } from "./storage";

/** Public on purpose: see `seedDemoAdmin`. */
export const DEMO_ADMIN_PASSWORD = "demo-admin";

/**
 * Payload pushes the SQLite schema only when NODE_ENV isn't "production", so the demo on `pnpm build && pnpm start`
 * would have no tables. This is the same drizzle-kit push, called through the adapter's own `requireDrizzleKit`.
 * The demo database is disposable: it applies warnings instead of prompting for them.
 */
const pushSqliteSchema = async (payload: Payload): Promise<void> => {
  // The SQLite demo is the only caller (payload.config.ts), so the adapter is the SQLite one.
  const adapter = payload.db as unknown as SQLiteAdapter;
  const { pushSchema } = adapter.requireDrizzleKit();
  // The adapter types its client wider than drizzle-kit's signature does; it is the same object.
  const db = adapter.drizzle as unknown as Parameters<typeof pushSchema>[1];
  const { apply, warnings } = await pushSchema(adapter.schema, db);
  for (const warning of warnings) payload.logger.warn(`[demo database] ${warning}`);
  await apply();
};

/**
 * The demo admin the sign-in form is prefilled with (`admin.autoLogin.prefillOnly`). The password is public on purpose:
 * the demo is open to everyone, as the own admin's one-click demo sign-in is. It is reset on every start, so an older
 * demo file with another password still signs in. Never runs on Postgres.
 */
const seedDemoAdmin = async (payload: Payload): Promise<void> => {
  const { docs } = await payload.find({
    collection: "users",
    where: { email: { equals: DEMO_ADMIN.email } },
    limit: 1,
    depth: 0,
  });
  const existing = docs[0];
  if (existing) {
    await payload.update({ collection: "users", id: existing.id, data: { password: DEMO_ADMIN_PASSWORD, role: "admin" } });
    return;
  }
  await payload.create({
    collection: "users",
    data: { id: DEMO_ADMIN.userId, email: DEMO_ADMIN.email, password: DEMO_ADMIN_PASSWORD, name: "Демо-адміністратор", role: "admin" },
  });
};

/** `onInit` of the SQLite demo. Never runs on Postgres. */
export const initDemoDatabase = async (payload: Payload): Promise<void> =>
  withInitLock(getDataDir(), async () => {
    if (process.env.NODE_ENV === "production") await pushSqliteSchema(payload);
    await seedDemoAdmin(payload);
    await seedDemoData(payload);
  });
