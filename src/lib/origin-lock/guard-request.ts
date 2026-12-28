import { ACCESS_JWT_HEADER, readAccessSetup, verifyAccessJwt } from "@/lib/cloudflare-access/verify-access-jwt";
import { isCronAuthorized } from "@/lib/cron/check-cron-secret";
import { getDatabaseUrl } from "@/payload/env";
import { secretMatches } from "@/lib/http/secret-matches";

/**
 * The app side of «Cloudflare can't be bypassed» (spec 022):
 * 1. origin lock: every request carries `X-Origin-Auth: <ORIGIN_SECRET>`, added by a Cloudflare Transform Rule;
 * 2. Cloudflare Access: the admin and the CMS REST API also need a valid Access JWT.
 * Each is off while its env values are empty. Exemptions are matched on the path exactly as it arrived; what needs
 * Access is matched on the decoded, lower-cased path, so a doubtful spelling is checked rather than let through.
 */

export const ORIGIN_HEADER = "x-origin-auth";

const HEALTH_PATH = "/api/health";
const CRON_PREFIX = "/api/cron/";

/** Photo files the CMS serves itself: the public site shows them, so no Access (the origin lock still applies). */
const PUBLIC_FILE = /^\/api\/cms\/(property-photos|post-covers|agent-photos)\/file\/[^/]+$/;

const ACCESS_BASES = ["/admin", "/api/cms"];

type Env = Record<string, string | undefined>;

/** `ORIGIN_SECRET_PREVIOUS` is accepted too, so the secret can be rotated without downtime (docs/setup.md). */
const originSecrets = (env: Env): string[] =>
  [env.ORIGIN_SECRET, env.ORIGIN_SECRET_PREVIOUS].map((value) => value?.trim() ?? "").filter((value) => value !== "");

const hasOriginSecret = (request: Request, secrets: string[]): boolean => {
  const given = request.headers.get(ORIGIN_HEADER) ?? "";
  return given !== "" && secrets.some((secret) => secretMatches(given, secret));
};

const normalizePath = (pathname: string): string => {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // Malformed escapes: classify what arrived.
  }
  return decoded.replace(/\/{2,}/g, "/").toLowerCase();
};

export const needsAccess = (pathname: string, method: string): boolean => {
  if ((method === "GET" || method === "HEAD") && PUBLIC_FILE.test(pathname)) return false;
  const path = normalizePath(pathname);
  return ACCESS_BASES.some((base) => path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}.`));
};

let warnedUnlocked = false;

/** Why the request is refused, or null to let it through. `verify` is replaced by tests only. */
export const refusalFor = async (
  request: Request,
  pathname: string,
  env: Env = process.env,
  verify: typeof verifyAccessJwt = verifyAccessJwt,
): Promise<"origin" | "access" | null> => {
  // The uptime check calls it from outside, the container health check from inside.
  if (pathname === HEALTH_PATH) return null;
  // The server's own cron calls the app directly, not through Cloudflare.
  if (pathname.startsWith(CRON_PREFIX) && isCronAuthorized(request)) return null;

  const secrets = originSecrets(env);
  if (secrets.length > 0) {
    if (!hasOriginSecret(request, secrets)) return "origin";
  } else if (!warnedUnlocked && env.NODE_ENV === "production" && getDatabaseUrl(env) !== null) {
    warnedUnlocked = true;
    console.warn("[origin-lock] ORIGIN_SECRET is empty: the app answers requests that don't come through Cloudflare.");
  }

  if (!needsAccess(pathname, request.method)) return null;
  const access = readAccessSetup(env);
  if (access.state === "off") return null;
  if (access.state === "invalid") {
    console.error("[access] set both CF_ACCESS_TEAM_DOMAIN and CF_ACCESS_AUD: the admin is closed until then.");
    return "access";
  }
  return (await verify(request.headers.get(ACCESS_JWT_HEADER), access.config)) ? null : "access";
};
