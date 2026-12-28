/**
 * Which database Payload runs on and what signs its tokens. Pure and free of imports: the config, the Payload CLI and
 * the build guard (loaded by `next.config.ts`, without the "@/" alias) all read it.
 * `DATABASE_URL` set = Postgres, empty = a local SQLite file (the offline demo).
 */

type Env = Record<string, string | undefined>;

const DEV_SECRET = "payload-dev-secret-not-for-production";

export const getDatabaseUrl = (env: Env = process.env): string | null => env.DATABASE_URL?.trim() || null;

export const hasPayloadSecret = (env: Env = process.env): boolean => (env.PAYLOAD_SECRET?.trim() ?? "") !== "";

export const PAYLOAD_SECRET_REQUIRED =
  "PAYLOAD_SECRET is required when DATABASE_URL is set (Postgres). Set a long random value (docs/setup.md), " +
  "or unset DATABASE_URL to run the SQLite demo.";

let warned = false;

export const getPayloadSecret = (env: Env = process.env): string => {
  const value = env.PAYLOAD_SECRET?.trim() ?? "";
  if (value !== "") return value;
  if (getDatabaseUrl(env) !== null) throw new Error(PAYLOAD_SECRET_REQUIRED);
  if (!warned) {
    warned = true;
    console.warn("PAYLOAD_SECRET is empty: the demo CMS signs with a fixed dev secret. Set it in a public deploy.");
  }
  return DEV_SECRET;
};

/**
 * `APP_ENV=development`: the Vercel development project, whose stable site and every preview share one R2 bucket, so
 * the admin asks before any step that deletes a photo file (spec 022). Any other value or none (HostPro, the SQLite
 * demo) = no extra step. Read per request, on the server only.
 */
export const isDevelopmentAppEnv = (env: Env = process.env): boolean => env.APP_ENV?.trim().toLowerCase() === "development";
