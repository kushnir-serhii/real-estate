// Relative import: next.config.ts (build guard) loads this file without the "@/" alias.
import { getDatabaseUrl } from "../payload/env";

/**
 * Where the data lives: the CMS (Payload) on Postgres when `DATABASE_URL` is set, else on a local SQLite demo file.
 * "Demo mode" is the SQLite one: demo banner, stub Google sign-in, one-click admin, data reset.
 */
export const isDemoEnv = (env: Record<string, string | undefined>): boolean => getDatabaseUrl(env) === null;

/** Read lazily (never at import time). */
export const isDemoMode = (): boolean => isDemoEnv(process.env);

const CACHE_EPOCH_KEY = "__demoCacheEpoch";
type CacheEpochGlobal = typeof globalThis & { [CACHE_EPOCH_KEY]?: string };

/**
 * The data-cache scope for cached reads (`unstable_cache` keys). Postgres is shared by every process.
 * The SQLite demo file can be deleted and seeded again between processes, while the data cache in `.next/cache`
 * outlives restarts and rebuilds: without a per-process epoch a restart would serve the previous file's data.
 * Kept on `globalThis`, so HMR keeps it.
 */
export const getCacheScope = (): string => {
  if (!isDemoMode()) return "postgres";
  const holder: CacheEpochGlobal = globalThis;
  holder[CACHE_EPOCH_KEY] ??= crypto.randomUUID();
  return `demo:${holder[CACHE_EPOCH_KEY]}`;
};
