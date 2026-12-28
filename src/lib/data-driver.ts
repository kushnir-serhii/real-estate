import { z } from "zod";
// Relative import: next.config.ts (build guard) loads this file without the "@/" alias.
import { getSupabasePublicEnvOrNull, hasSupabasePublicEnv } from "./supabase/env";
import { getDatabaseUrl } from "../payload/env";

/**
 * Where the data comes from: `supabase` (Postgres + RLS), `demo` (typed mock data in memory, no accounts, no Docker)
 * or `payload` (the CMS: Postgres when `DATABASE_URL` is set, else a SQLite demo file; spec 022, not the default yet).
 * `DATA_DRIVER` empty: `supabase` when the public Supabase env is set, otherwise `demo`.
 */
export const DATA_DRIVERS = ["demo", "supabase", "payload"] as const;
export type DataDriver = (typeof DATA_DRIVERS)[number];

const dataDriverSchema = z.enum(DATA_DRIVERS);

/** Pure resolution: an invalid value fails loudly instead of silently picking a driver. */
export const resolveDataDriver = (raw: string | undefined, supabaseConfigured: boolean): DataDriver => {
  const value = raw?.trim();
  if (value) {
    const parsed = dataDriverSchema.safeParse(value);
    if (!parsed.success) {
      throw new Error(`Invalid DATA_DRIVER "${value}": use "demo", "supabase" or "payload", or leave it empty for auto.`);
    }
    return parsed.data;
  }
  return supabaseConfigured ? "supabase" : "demo";
};

/** Same on an explicit env object (site URL, build guard). */
export const resolveDataDriverFromEnv = (env: Record<string, string | undefined>): DataDriver =>
  resolveDataDriver(env.DATA_DRIVER, hasSupabasePublicEnv(env));

/** Read lazily (never at import time). */
export const getDataDriver = (): DataDriver =>
  resolveDataDriver(process.env.DATA_DRIVER, getSupabasePublicEnvOrNull() !== null);

const isDemo = (driver: DataDriver, env: Record<string, string | undefined>): boolean =>
  driver === "demo" || (driver === "payload" && getDatabaseUrl(env) === null);

/** Offline demo data (the in-memory store, or the CMS on SQLite): demo banner, stub Google sign-in. */
export const isDemoMode = (): boolean => isDemo(getDataDriver(), process.env);

/** Same on an explicit env object. */
export const isDemoEnv = (env: Record<string, string | undefined>): boolean => isDemo(resolveDataDriverFromEnv(env), env);

/** Loads the current driver's module; the others never enter the request. */
export const loadByDriver = <T>(loaders: Record<DataDriver, () => Promise<T>>): Promise<T> => loaders[getDataDriver()]();

/**
 * Can the public pages read data at all? Always on `demo` and `payload`; on `supabase` only when its env is set
 * (otherwise pages render their empty states instead of failing).
 */
export const hasPublicData = (): boolean => getDataDriver() !== "supabase" || getSupabasePublicEnvOrNull() !== null;

const CACHE_EPOCH_KEY = "__demoCacheEpoch";
type CacheEpochGlobal = typeof globalThis & { [CACHE_EPOCH_KEY]?: string };

/**
 * The data-cache scope for cached reads (`unstable_cache` keys). `supabase` is shared by every process.
 * The demo store lives in memory per process, while the data cache in `.next/cache` outlives restarts and
 * rebuilds: without a per-process epoch a restart would serve the previous process's edits (or an old seed).
 * Kept on `globalThis`, so HMR keeps it like it keeps the store.
 */
export const getCacheScope = (): string => {
  const driver = getDataDriver();
  // The SQLite demo file can be deleted and seeded again between processes, like the in-memory store.
  if (!isDemo(driver, process.env)) return driver;
  const holder: CacheEpochGlobal = globalThis;
  holder[CACHE_EPOCH_KEY] ??= crypto.randomUUID();
  return `${driver}:${holder[CACHE_EPOCH_KEY]}`;
};
