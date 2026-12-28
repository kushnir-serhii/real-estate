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

/**
 * Connections per process. A serverless host runs many instances at once, each with its own pool, so it gets a small
 * one (and `DATABASE_URL` there is the pooled endpoint). `DATABASE_POOL_MAX` overrides; `VERCEL` is only a hint.
 * Not below a few: a request inside a transaction may still read outside it.
 */
export const getPoolMax = (env: Record<string, string | undefined> = process.env): number => {
  const configured = Number(env.DATABASE_POOL_MAX);
  if (Number.isInteger(configured) && configured > 0) return configured;
  return env.VERCEL ? 5 : 10;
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
    : postgresAdapter({
        ...ids,
        pool: { connectionString: databaseUrl, max: getPoolMax() },
        push: false,
        prodMigrations: migrations,
      });
