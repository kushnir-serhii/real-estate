import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";

/**
 * Cloudflare Access (spec 022): Cloudflare signs every request it lets through to a protected path with a JWT in
 * `Cf-Access-Jwt-Assertion`. The app checks it itself, so the admin stays closed even if the edge is bypassed.
 * Server only (used by `src/proxy.ts`). Both env values empty = the check is off (no Cloudflare proxy in front).
 */

type Env = Record<string, string | undefined>;

export const ACCESS_JWT_HEADER = "cf-access-jwt-assertion";

const CERTS_PATH = "/cdn-cgi/access/certs";
const TIMEOUT_MS = 5000;

export type AccessConfig = { issuer: string; audience: string };

export type AccessSetup = { state: "off" } | { state: "invalid" } | { state: "on"; config: AccessConfig };

/** `myteam.cloudflareaccess.com` or an https URL → the origin, which is the token's `iss`. Plain http: localhost only. */
const toIssuer = (value: string): string | null => {
  const text = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol === "http:" && !local) return null;
  // A bare team name is a mistake, not a host.
  if (!local && !url.hostname.includes(".")) return null;
  return url.origin;
};

/** Half a configuration is `invalid`: the caller refuses the request instead of silently dropping the check. */
export const readAccessSetup = (env: Env = process.env): AccessSetup => {
  const team = env.CF_ACCESS_TEAM_DOMAIN?.trim() ?? "";
  const audience = env.CF_ACCESS_AUD?.trim() ?? "";
  if (team === "" && audience === "") return { state: "off" };
  const issuer = team === "" ? null : toIssuer(team);
  return issuer === null || audience === "" ? { state: "invalid" } : { state: "on", config: { issuer, audience } };
};

const keySets = new Map<string, JWTVerifyGetKey>();

/** The team's signing keys, fetched once and cached by `jose` (refetched when a new key id appears). */
const remoteKeys = (issuer: string): JWTVerifyGetKey => {
  const cached = keySets.get(issuer);
  if (cached) return cached;
  const keys = createRemoteJWKSet(new URL(CERTS_PATH, issuer), { timeoutDuration: TIMEOUT_MS });
  keySets.set(issuer, keys);
  return keys;
};

/** True for a token signed by the team, for this Access app, not expired. `keys` is replaced by tests only. */
export const verifyAccessJwt = async (
  token: string | null,
  { issuer, audience }: AccessConfig,
  keys: JWTVerifyGetKey = remoteKeys(issuer),
): Promise<boolean> => {
  if (!token) return false;
  try {
    await jwtVerify(token, keys, { issuer, audience, algorithms: ["RS256"], requiredClaims: ["exp"] });
    return true;
  } catch (error) {
    // The reason only, never the token. A keys endpoint that doesn't answer shows up here too.
    console.warn(`[access] token refused: ${error instanceof errors.JOSEError ? error.code : "keys unavailable"}`);
    return false;
  }
};
