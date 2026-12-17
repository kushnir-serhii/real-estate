import { signToken, verifyToken } from "./signed-token";

/**
 * Demo visitor session (spec 019): a signed `httpOnly` cookie like the demo admin's, but a different cookie and a
 * different signing purpose, so the two never verify as each other. The payload carries the visitor's id, email and
 * name (signed, so trusted) and the session version: «sign out everywhere» bumps the version in the store, which
 * invalidates the cookies of other browsers (`visitors.ts`). No `server-only` import: `proxy.ts` uses it too.
 */

export const DEMO_VISITOR_COOKIE_NAME = "demo_visitor_session";
export const DEMO_VISITOR_MAX_AGE_S = 7 * 24 * 60 * 60;

/** The demo Google account behind the stub consent page. The uuid matches the seeded `auth.users` row. */
export const DEMO_VISITOR = {
  userId: "00000000-0000-4000-8000-0000000000c1",
  email: "visitor@example.com",
  name: "Demo Visitor",
} as const;

const PURPOSE = "demo-visitor";

export type DemoVisitorSession = { userId: string; email: string; name: string; version: number; exp: number };

export const signVisitorSession = (
  visitor: { userId: string; email: string; name: string; version: number },
  nowMs: number = Date.now(),
): Promise<string> =>
  signToken(
    PURPOSE,
    { role: "visitor", uid: visitor.userId, email: visitor.email, name: visitor.name, ver: visitor.version },
    DEMO_VISITOR_MAX_AGE_S,
    nowMs,
  );

/** The visitor when the signature matches and it hasn't expired (the version is checked against the store by the caller). */
export const verifyVisitorSession = async (
  token: string | undefined | null,
  nowMs: number = Date.now(),
): Promise<DemoVisitorSession | null> => {
  const claims = await verifyToken(PURPOSE, token, nowMs);
  if (claims === null || claims.role !== "visitor") return null;
  const { uid, email, name, ver, exp } = claims;
  if (typeof uid !== "string" || typeof email !== "string" || typeof name !== "string") return null;
  if (typeof ver !== "number" || !Number.isInteger(ver)) return null;
  return { userId: uid, email, name, version: ver, exp };
};
