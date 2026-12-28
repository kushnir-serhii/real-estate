import { mkdirSync } from "node:fs";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { sqliteAdapter } from "@payloadcms/db-sqlite";

import { migrations } from "../migrations";

// Relative to the project root, where `next` and the Payload CLI run. Vercel: only /tmp is writable (per instance).
const sqliteUrl = (): string => {
  if (process.env.VERCEL) return "file:/tmp/payload.db";
  mkdirSync(".data", { recursive: true });
  return "file:./.data/payload.db";
};

/**
 * Postgres: the schema changes only through the committed migrations (`src/migrations/`). A production server applies
 * the pending ones on start; in development run `pnpm payload migrate`.
 * SQLite: no migrations, the schema is pushed (see `init-demo.ts` for production builds).
 */
export const getDatabaseAdapter = (databaseUrl: string | null) =>
  databaseUrl === null
    ? sqliteAdapter({ client: { url: sqliteUrl() } })
    : postgresAdapter({ pool: { connectionString: databaseUrl }, push: false, prodMigrations: migrations });
