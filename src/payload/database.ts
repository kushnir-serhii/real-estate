import { mkdirSync } from "node:fs";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { sqliteAdapter } from "@payloadcms/db-sqlite";

import { migrations } from "../migrations";
import { getDataDir } from "./storage";

// Relative to the project root, where `next` and the Payload CLI run.
const sqliteUrl = (): string => {
  const dir = getDataDir().replaceAll("\\", "/");
  mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true });
  return `file:${dir}/cms-demo.db`;
};

// Ids are uuid strings, as in the old schema; the seed sets its own.
const ids = { idType: "uuid", allowIDOnCreate: true } as const;

/**
 * Postgres: the schema changes only through the committed migrations (`src/migrations/`). A production server applies
 * the pending ones on start; in development run `pnpm payload migrate`.
 * SQLite: no migrations, the schema is pushed (see `init-demo.ts` for production builds).
 */
export const getDatabaseAdapter = (databaseUrl: string | null) =>
  databaseUrl === null
    ? sqliteAdapter({ ...ids, client: { url: sqliteUrl() }, wal: true, busyTimeout: 30_000 })
    : postgresAdapter({ ...ids, pool: { connectionString: databaseUrl }, push: false, prodMigrations: migrations });
