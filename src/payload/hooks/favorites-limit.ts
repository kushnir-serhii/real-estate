import { sql } from "@payloadcms/db-postgres";
import type { CollectionBeforeChangeHook, PayloadRequest } from "payload";
import { APIError } from "payload";

import { USER_FAVORITES_MAX } from "../../lib/db/user-favorites-values";

type PostgresSessions = {
  drizzle: { execute: (query: unknown) => Promise<unknown> };
  sessions: Record<string, { db: PostgresSessions["drizzle"] } | undefined>;
};

/** Serialises one customer's concurrent inserts on Postgres, so two can't both pass the count. SQLite has one writer. */
const lockCustomer = async (req: PayloadRequest, customer: string): Promise<void> => {
  if (req.payload.db.name !== "postgres") return;
  // The Postgres adapter keeps the open transaction of a request under its id; the base type doesn't say so.
  const adapter = req.payload.db as unknown as PostgresSessions;
  const transactionID = await req.transactionID;
  const db = (transactionID === undefined ? undefined : adapter.sessions[String(transactionID)]?.db) ?? adapter.drizzle;
  await db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${customer}, 0))`);
};

/** At most 100 saved properties per customer (the `favorites_limit` trigger). */
export const enforceFavoritesLimit: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create") return data;
  const customer = String(data.customer);
  await lockCustomer(req, customer);
  const { totalDocs } = await req.payload.count({ collection: "favorites", where: { customer: { equals: customer } }, req });
  if (totalDocs >= USER_FAVORITES_MAX) {
    throw new APIError(`Можна зберегти не більше ${USER_FAVORITES_MAX} об’єктів`, 400, undefined, true);
  }
  return data;
};
