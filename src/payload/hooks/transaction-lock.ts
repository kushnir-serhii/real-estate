// Relative imports only: the Payload CLI loads this file too.
import { sql } from "@payloadcms/db-postgres";
import type { PayloadRequest } from "payload";

type PostgresSessions = {
  drizzle: { execute: (query: unknown) => Promise<unknown> };
  sessions: Record<string, { db: PostgresSessions["drizzle"] } | undefined>;
};

/**
 * Serialises concurrent writes that share `key` until the request's transaction ends, so two can't both pass the same
 * count. Postgres only: SQLite has one writer.
 */
export const lockForTransaction = async (req: PayloadRequest, key: string): Promise<void> => {
  if (req.payload.db.name !== "postgres") return;
  // The Postgres adapter keeps the open transaction of a request under its id; the base type doesn't say so.
  const adapter = req.payload.db as unknown as PostgresSessions;
  const transactionID = await req.transactionID;
  const db = (transactionID === undefined ? undefined : adapter.sessions[String(transactionID)]?.db) ?? adapter.drizzle;
  await db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
};
