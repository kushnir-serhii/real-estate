import { signToken, verifyToken } from "./signed-token";

/**
 * Demo admin session (spec 011): a signed cookie, no accounts. The signing lives in `signed-token.ts` (shared with
 * the visitor cookie, which can never verify as this one). No `server-only` import: `proxy.ts` uses it too.
 */

export const DEMO_COOKIE_NAME = "demo_admin_session";
export const DEMO_SESSION_MAX_AGE_S = 7 * 24 * 60 * 60;

/** The demo admin. The uuid matches the `admins` row of the seed. */
export const DEMO_ADMIN = { userId: "00000000-0000-4000-8000-0000000000b1", email: "demo@example.com" } as const;

const PURPOSE = "demo-admin";

export type DemoSession = { role: "admin"; exp: number };

/** `<base64url payload>.<base64url signature>`; valid for `DEMO_SESSION_MAX_AGE_S` from `nowMs`. */
export const signDemoSession = (nowMs: number = Date.now()): Promise<string> =>
  signToken(PURPOSE, { role: "admin" }, DEMO_SESSION_MAX_AGE_S, nowMs);

/** The session when the signature matches and it hasn't expired. */
export const verifyDemoSession = async (
  token: string | undefined | null,
  nowMs: number = Date.now(),
): Promise<DemoSession | null> => {
  const claims = await verifyToken(PURPOSE, token, nowMs);
  return claims !== null && claims.role === "admin" ? { role: "admin", exp: claims.exp } : null;
};
