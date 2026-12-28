// Relative imports only: next.config.ts loads this file without the "@/" alias.
import { isDemoEnv } from "./data-driver";
import { getSiteUrl } from "./site-url";
import { hasPayloadSecret, PAYLOAD_SECRET_REQUIRED } from "../payload/env";

/**
 * Production-build guard. A build on Postgres (`DATABASE_URL`) needs `PAYLOAD_SECRET` and the real
 * `NEXT_PUBLIC_SITE_URL` (or `SEO_ALLOW_LOCALHOST=1` for a local build), so it fails with a clear message instead of
 * shipping a broken site. The SQLite demo needs nothing. Returns whether the build is the demo.
 */
export const assertBuildEnv = (env: Record<string, string | undefined> = process.env): boolean => {
  if (isDemoEnv(env)) return true;
  if (!hasPayloadSecret(env)) throw new Error(PAYLOAD_SECRET_REQUIRED);
  // Throws on a missing or invalid site URL.
  getSiteUrl({ ...env, NODE_ENV: "production", NEXT_PHASE: "phase-production-build" });
  return false;
};

/** Warnings for a demo build (printed once from next.config.ts, which is where a single process runs). */
export const demoBuildWarnings = (env: Record<string, string | undefined> = process.env): string[] => {
  const url = env.NEXT_PUBLIC_SITE_URL?.trim();
  const usable = url !== undefined && url !== "" && URL.canParse(url);
  // On Vercel `getSiteUrl` uses the project's own domain.
  return usable || env.SEO_ALLOW_LOCALHOST === "1" || env.VERCEL_PROJECT_PRODUCTION_URL
    ? []
    : [
        "NEXT_PUBLIC_SITE_URL is empty or invalid: canonical URLs use http://localhost:3000. Set it to the real domain before deploying.",
      ];
};

/** A build on Postgres without the origin lock is allowed (Vercel has no Cloudflare proxy in front), but said aloud. */
export const originLockWarnings = (env: Record<string, string | undefined> = process.env): string[] =>
  isDemoEnv(env) || (env.ORIGIN_SECRET?.trim() ?? "") !== ""
    ? []
    : [
        "ORIGIN_SECRET is empty: the app will answer requests that bypass Cloudflare. Set it where Cloudflare proxies the site (docs/setup.md).",
      ];
